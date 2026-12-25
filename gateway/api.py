"""Loopback and optional local Wi-Fi HTTP/WebSocket boundary.

Imports no terminal, broker server, or hardware modules at import time.
"""
import asyncio
import ipaddress

from fastapi import FastAPI, File, Form, Request, UploadFile, WebSocket, WebSocketDisconnect
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from pydantic import ValidationError
from starlette.exceptions import HTTPException
from starlette.responses import JSONResponse

from .authentication import CredentialStore
from .config import GatewaySettings
from .database import GatewayDatabase
from .document_service import DocumentService
from .errors import GatewayError, broker_status
from .ipc_client import IpcClient
from .ipc_protocol import decode_json, public_id
from .schemas import (
    CancellationSubmission,
    CommandSubmission,
    PairingClaimRequest,
    PairingCodeRequest,
    RagAskRequest,
    UserAuthRequest,
)
from .web_auth import WebAuthService, WebIdentity

API_VERSION = "1.0"

_PUBLIC_WEB_GET_PATHS = frozenset({"/api/v1/health"})
_PUBLIC_WEB_POST_PATHS = frozenset({
    "/api/v1/auth/register",
    "/api/v1/auth/login",
    "/api/v1/pairing/claim",
})
_DEFAULT_DEV_CORS_ORIGINS = (
    "http://localhost:3000",
    "http://localhost:5173",
    "http://localhost:8081",
    "http://127.0.0.1:3000",
    "http://127.0.0.1:5173",
    "http://127.0.0.1:8081",
)


def error_response(code, status):
    headers = {"WWW-Authenticate": "Bearer"} if status == 401 else None
    return JSONResponse({"api_version": API_VERSION, "error": {"code": code}}, status_code=status, headers=headers)


class LocalBoundary:
    """Limits admission and body bytes before framework parsing or IPC work."""
    def __init__(self, app, settings, store, web_auth: WebAuthService | None = None):
        self.app, self.settings, self.store, self.web_auth = app, settings, store, web_auth
        self.active = 0

    def _is_public_route(self, method: str, path: str) -> bool:
        if method == "OPTIONS" and self.settings.web_enabled:
            return True
        if method == "GET" and path in _PUBLIC_WEB_GET_PATHS:
            return True
        if self.settings.web_enabled and method == "POST" and path in _PUBLIC_WEB_POST_PATHS:
            return True
        return False

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        admitted = False
        started = False

        async def safe_send(message):
            nonlocal started
            if message["type"] == "http.response.start":
                started = True
                message["headers"] = list(message.get("headers", [])) + [
                    (b"cache-control", b"no-store"), (b"x-content-type-options", b"nosniff")]
            await send(message)

        try:
            headers = scope.get("headers", [])
            method = scope.get("method", "GET")
            path = scope.get("path", "")

            if not self.settings.web_enabled:
                peer = scope.get("client")
                try:
                    loopback = peer and ipaddress.ip_address(peer[0]).is_loopback
                except ValueError:
                    loopback = False
                if not loopback:
                    raise GatewayError("FORBIDDEN", 403)
                hosts = [value for key, value in headers if key.lower() == b"host"]
                allowed = {"127.0.0.1", "localhost", "[::1]", self.settings.host}
                allowed |= {f"{host}:{self.settings.port}" for host in list(allowed)}
                if len(hosts) != 1 or hosts[0].decode("latin-1").lower() not in allowed:
                    raise GatewayError("FORBIDDEN", 403)
                if scope.get("query_string") or any(key.lower() == b"origin" for key, _ in headers):
                    raise GatewayError("FORBIDDEN", 403)

            if self.active >= self.settings.max_connections:
                raise GatewayError("GATEWAY_BUSY", 503)
            self.active += 1
            admitted = True

            if not self._is_public_route(method, path):
                if self.settings.web_enabled and self.web_auth is not None:
                    identity = self.web_auth.authenticate_headers(headers)
                    scope.setdefault("state", {})["identity"] = identity
                    scope["state"]["principal"] = identity.principal
                else:
                    principal = self.store.authenticate(headers)
                    scope.setdefault("state", {})["principal"] = principal
                    scope["state"]["identity"] = WebIdentity(principal=principal, auth_type="LOCAL_BEARER", role="admin")

            is_upload = self.settings.web_enabled and method == "POST" and path == "/api/v1/documents"
            max_bytes = (self.settings.max_upload_bytes + 65536) if is_upload else self.settings.max_body_bytes
            lengths = [value for key, value in headers if key.lower() == b"content-length"]
            try:
                if len(lengths) > 1 or (lengths and (int(lengths[0]) < 0 or int(lengths[0]) > max_bytes)):
                    raise GatewayError("REQUEST_TOO_LARGE", 413)
            except ValueError:
                raise GatewayError("INVALID_REQUEST", 422) from None

            if is_upload:
                # Let FastAPI stream/parse multipart form uploads directly without buffering twice.
                await self.app(scope, receive, safe_send)
                return

            body = bytearray()
            async with asyncio.timeout(self.settings.body_timeout):
                while True:
                    message = await receive()
                    if message["type"] == "http.disconnect":
                        return
                    if message["type"] != "http.request":
                        raise GatewayError("INVALID_REQUEST", 422)
                    chunk = message.get("body", b"")
                    if len(body) + len(chunk) > max_bytes:
                        raise GatewayError("REQUEST_TOO_LARGE", 413)
                    body.extend(chunk)
                    if not message.get("more_body", False):
                        break
            if method == "POST":
                types = [value for key, value in headers if key.lower() == b"content-type"]
                if len(types) != 1 or types[0].split(b";", 1)[0].strip().lower() != b"application/json":
                    raise GatewayError("INVALID_REQUEST", 422)
            elif body:
                raise GatewayError("INVALID_REQUEST", 422)
            scope.setdefault("state", {})["bounded_body"] = bytes(body)

            async def replay():
                return {"type": "http.request", "body": bytes(body), "more_body": False}

            await self.app(scope, replay, safe_send)
        except GatewayError as error:
            if not started:
                await error_response(error.code, error.status)(scope, receive, safe_send)
        except TimeoutError:
            if not started:
                await error_response("COMMAND_TIMEOUT", 504)(scope, receive, safe_send)
        except Exception:
            if not started:
                await error_response("INTERNAL_ERROR", 500)(scope, receive, safe_send)
        finally:
            if admitted:
                self.active -= 1


def create_app(settings=None, *, client=None, store=None, db=None, web_auth=None, doc_service=None):
    settings = settings or GatewaySettings.load()
    client = client or IpcClient(settings)
    store = store or CredentialStore(settings.credential_directory)

    if settings.web_enabled:
        db = db or GatewayDatabase(settings.resolved_db_path)
        web_auth = web_auth or WebAuthService(db, settings.credential_directory, local_store=store)
        doc_service = doc_service or DocumentService(
            db, settings.resolved_uploads_directory, max_upload_bytes=settings.max_upload_bytes
        )

    app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
    app.router.redirect_slashes = False
    app.add_middleware(LocalBoundary, settings=settings, store=store, web_auth=web_auth)
    if settings.web_enabled:
        origins = list(settings.cors_origins) if settings.cors_origins else list(_DEFAULT_DEV_CORS_ORIGINS)
        allow_creds = "*" not in origins
        app.add_middleware(
            CORSMiddleware,
            allow_origins=origins,
            allow_credentials=allow_creds,
            allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
            allow_headers=["Authorization", "Content-Type"],
        )

    @app.exception_handler(GatewayError)
    async def gateway_error(request, error):
        return error_response(error.code, error.status)

    @app.exception_handler(RequestValidationError)
    async def validation_error(request, error):
        return error_response("INVALID_REQUEST", 422)

    @app.exception_handler(HTTPException)
    async def http_error(request, error):
        return error_response("NOT_FOUND" if error.status_code == 404 else "INVALID_REQUEST", error.status_code)

    async def forward(request, action, permission, payload=None):
        principal = request.state.principal
        principal.authorize(permission, (payload or {}).get("parameters"))
        return await asyncio.to_thread(client.request, action, principal.principal_id, payload)

    def parse(request, schema):
        try:
            return schema.model_validate(decode_json(request.state.bounded_body))
        except (ValidationError, ValueError, TypeError):
            raise GatewayError("INVALID_REQUEST", 422) from None

    async def submit(request, payload):
        receipt = await forward(request, "SUBMIT", payload["command_type"], payload)
        if db is not None:
            db.record_command(
                request.state.principal.principal_id,
                receipt.get("request_id", payload["request_id"]),
                payload["command_type"],
                receipt.get("mode"),
                receipt["state"],
                receipt.get("error_code"),
            )
        status = (broker_status(receipt.get("error_code")) if receipt["state"] == "REJECTED"
                  else 202 if receipt["state"] in {"PENDING", "RUNNING", "CANCEL_REQUESTED"} else 200)
        return JSONResponse({"api_version": API_VERSION, "command": receipt}, status_code=status)

    @app.get("/api/v1/health")
    async def health():
        return {"api_version": API_VERSION, "gateway_state": "OK", "terminal_checked": False}

    @app.get("/api/v1/device/status")
    async def status(request: Request):
        return {"api_version": API_VERSION, "terminal": await forward(request, "STATUS", "GET_STATUS")}

    @app.get("/api/v1/device/capabilities")
    async def capabilities(request: Request):
        auth_mode = request.state.identity.auth_type if hasattr(request.state, "identity") else "LOCAL_BEARER"
        return {"api_version": API_VERSION, "gateway_authentication": auth_mode,
                "terminal": await forward(request, "CAPABILITIES", "GET_CAPABILITIES")}

    @app.post("/api/v1/commands")
    async def commands(request: Request):
        return await submit(request, parse(request, CommandSubmission).model_dump())

    @app.get("/api/v1/commands/{request_id}")
    async def operation(request_id: str, request: Request):
        if not public_id(request_id):
            raise GatewayError("INVALID_REQUEST", 422)
        receipt = await forward(request, "OPERATION", "GET_STATUS", {"request_id": request_id})
        if db is not None:
            db.record_command(
                request.state.principal.principal_id,
                receipt.get("request_id", request_id),
                "START_MODE",
                receipt.get("mode"),
                receipt["state"],
                receipt.get("error_code"),
            )
        return {"api_version": API_VERSION, "command": receipt}

    @app.post("/api/v1/commands/{request_id}/cancel")
    async def cancel(request_id: str, request: Request):
        if not public_id(request_id):
            raise GatewayError("INVALID_REQUEST", 422)
        cancellation = parse(request, CancellationSubmission)
        return await submit(request, {"request_id": cancellation.request_id, "command_type": "CANCEL_OPERATION",
                                      "parameters": {"target_request_id": request_id}})

    if not settings.web_enabled:
        return app

    # ── Web / Local Wi-Fi Companion Routes ─────────────────────────────

    def require_admin(request: Request) -> WebIdentity:
        identity = getattr(request.state, "identity", None)
        if identity is None or identity.role != "admin":
            raise GatewayError("FORBIDDEN", 403)
        return identity

    @app.post("/api/v1/auth/register")
    async def register(request: Request):
        payload = parse(request, UserAuthRequest)
        if db.user_count() == 0:
            user = web_auth.register_user(payload.username, payload.password, role="admin")
            return JSONResponse({"api_version": API_VERSION, "user": user}, status_code=201)
        identity = web_auth.authenticate_headers(request.scope.get("headers", []))
        if identity.role != "admin":
            raise GatewayError("FORBIDDEN", 403)
        user = web_auth.register_user(payload.username, payload.password, role="user")
        return JSONResponse({"api_version": API_VERSION, "user": user}, status_code=201)

    @app.post("/api/v1/auth/login")
    async def login(request: Request):
        payload = parse(request, UserAuthRequest)
        result = web_auth.login(payload.username, payload.password)
        return {"api_version": API_VERSION, **result}

    @app.get("/api/v1/auth/me")
    async def auth_me(request: Request):
        identity = request.state.identity
        return {
            "api_version": API_VERSION,
            "auth_type": identity.auth_type,
            "role": identity.role,
            "principal_id": identity.principal.principal_id,
            "username": identity.username,
            "device_id": identity.device_id,
            "allowed_commands": sorted(identity.principal.allowed_commands),
            "allowed_modes": sorted(identity.principal.allowed_modes),
        }

    @app.post("/api/v1/pairing/code")
    async def create_pairing_code(request: Request):
        identity = require_admin(request)
        payload = parse(request, PairingCodeRequest)
        code = web_auth.generate_pairing_code(
            device_name=payload.device_name,
            created_by=identity.user_id,
            ttl_seconds=payload.ttl_seconds,
        )
        return JSONResponse({"api_version": API_VERSION, **code}, status_code=201)

    @app.post("/api/v1/pairing/claim")
    async def claim_pairing_code(request: Request):
        payload = parse(request, PairingClaimRequest)
        claimed = web_auth.claim_pairing_code(payload.pairing_code, payload.device_name)
        return JSONResponse({"api_version": API_VERSION, **claimed}, status_code=201)

    @app.get("/api/v1/pairing/devices")
    async def list_paired_devices(request: Request):
        require_admin(request)
        return {"api_version": API_VERSION, "devices": db.list_paired_devices()}

    @app.delete("/api/v1/pairing/devices/{device_id}")
    async def revoke_paired_device(device_id: str, request: Request):
        require_admin(request)
        if not db.revoke_paired_device(device_id):
            raise GatewayError("NOT_FOUND", 404)
        return {"api_version": API_VERSION, "revoked": True, "device_id": device_id}

    @app.get("/api/v1/events")
    async def poll_events(request: Request, since_seq: int = 0, limit: int = 50, request_id: str | None = None):
        if since_seq < 0 or not 1 <= limit <= 100:
            raise GatewayError("INVALID_REQUEST", 422)
        if request_id is not None and not public_id(request_id):
            raise GatewayError("INVALID_REQUEST", 422)
        payload = {"since_seq": since_seq, "limit": limit}
        if request_id is not None:
            payload["request_id"] = request_id
        data = await forward(request, "EVENTS", "GET_STATUS", payload)
        return {"api_version": API_VERSION, **data}

    @app.get("/api/v1/history")
    async def command_history(request: Request, limit: int = 50):
        if not 1 <= limit <= 100:
            raise GatewayError("INVALID_REQUEST", 422)
        rows = db.list_command_history(request.state.principal.principal_id, limit=limit)
        return {"api_version": API_VERSION, "commands": rows}

    @app.get("/api/v1/documents")
    async def list_documents(request: Request):
        return {"api_version": API_VERSION, "documents": doc_service.list_documents()}

    @app.post("/api/v1/documents")
    async def upload_document(
        request: Request,
        file: UploadFile = File(...),
        standard: str | None = Form(default=None),
        subject: str | None = Form(default=None),
        chapter: str | None = Form(default=None),
    ):
        raw_bytes = await file.read(settings.max_upload_bytes + 1)
        tags = {}
        if standard:
            tags["standard"] = standard[:32]
        if subject:
            tags["subject"] = subject[:64]
        if chapter:
            tags["chapter"] = chapter[:64]
        record = await asyncio.to_thread(
            doc_service.upload_and_index,
            file.filename or "document.txt",
            raw_bytes,
            request.state.principal.principal_id,
            tags,
        )
        return JSONResponse({"api_version": API_VERSION, "document": record}, status_code=201)

    @app.delete("/api/v1/documents/{doc_id}")
    async def delete_document(doc_id: str, request: Request):
        if not doc_service.delete_document(doc_id):
            raise GatewayError("NOT_FOUND", 404)
        return {"api_version": API_VERSION, "deleted": True, "doc_id": doc_id}

    @app.post("/api/v1/rag/ask")
    async def rag_ask(request: Request):
        payload = parse(request, RagAskRequest)
        answer = await asyncio.to_thread(doc_service.ask, payload.query, top_k=payload.top_k)
        return {"api_version": API_VERSION, **answer}

    @app.websocket("/api/v1/ws")
    async def websocket_stream(websocket: WebSocket):
        token = websocket.query_params.get("token")
        try:
            if token:
                identity = web_auth.authenticate_token(token)
            else:
                identity = web_auth.authenticate_headers(websocket.scope.get("headers", []))
            identity.principal.authorize("GET_STATUS")
        except GatewayError:
            await websocket.close(code=4401)
            return

        await websocket.accept()
        principal = identity.principal
        last_seq = 0
        last_status = None
        stop = asyncio.Event()

        async def push_loop():
            nonlocal last_seq, last_status
            while not stop.is_set():
                try:
                    status_snap = await asyncio.to_thread(
                        client.request, "STATUS", principal.principal_id, None
                    )
                    if status_snap != last_status:
                        last_status = status_snap
                        await websocket.send_json({"type": "status", "terminal": status_snap})
                    events_resp = await asyncio.to_thread(
                        client.request, "EVENTS", principal.principal_id, {"since_seq": last_seq, "limit": 50}
                    )
                    for event in events_resp.get("events", []):
                        await websocket.send_json({"type": "event", "event": event})
                    last_seq = max(last_seq, int(events_resp.get("latest_seq", last_seq)))
                except GatewayError as err:
                    await websocket.send_json({"type": "error", "code": err.code})
                except Exception:
                    break
                await asyncio.sleep(0.3)

        pusher = asyncio.create_task(push_loop())
        try:
            while True:
                msg = await websocket.receive_json()
                if not isinstance(msg, dict):
                    await websocket.send_json({"type": "error", "code": "INVALID_REQUEST"})
                    continue
                action = msg.get("action")
                if action == "ping":
                    await websocket.send_json({"type": "pong"})
                elif action == "submit":
                    try:
                        cmd = CommandSubmission.model_validate(msg.get("payload", {})).model_dump()
                        principal.authorize(cmd["command_type"], cmd.get("parameters"))
                        receipt = await asyncio.to_thread(client.request, "SUBMIT", principal.principal_id, cmd)
                        db.record_command(
                            principal.principal_id, receipt["request_id"], cmd["command_type"],
                            receipt.get("mode"), receipt["state"], receipt.get("error_code"),
                        )
                        await websocket.send_json({"type": "command", "command": receipt})
                    except (ValidationError, GatewayError) as err:
                        code = err.code if isinstance(err, GatewayError) else "INVALID_REQUEST"
                        await websocket.send_json({"type": "error", "code": code})
                elif action == "cancel":
                    target_id = msg.get("target_request_id")
                    req_id = msg.get("request_id")
                    if not public_id(target_id) or not public_id(req_id):
                        await websocket.send_json({"type": "error", "code": "INVALID_REQUEST"})
                        continue
                    try:
                        principal.authorize("CANCEL_OPERATION", {"target_request_id": target_id})
                        payload = {
                            "request_id": req_id,
                            "command_type": "CANCEL_OPERATION",
                            "parameters": {"target_request_id": target_id},
                        }
                        receipt = await asyncio.to_thread(client.request, "SUBMIT", principal.principal_id, payload)
                        await websocket.send_json({"type": "command", "command": receipt})
                    except GatewayError as err:
                        await websocket.send_json({"type": "error", "code": err.code})
                else:
                    await websocket.send_json({"type": "error", "code": "UNSUPPORTED_COMMAND"})
        except WebSocketDisconnect:
            pass
        finally:
            stop.set()
            pusher.cancel()
            try:
                await pusher
            except asyncio.CancelledError:
                pass

    return app
