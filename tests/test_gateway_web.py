"""Tests for Option A local Wi-Fi web API, SQLite DB, JWT/pairing, events, RAG upload, and WS."""
from dataclasses import asdict
import json
from pathlib import Path
import tempfile
import unittest
from unittest import mock

from fastapi.testclient import TestClient

from gateway.api import create_app
from gateway.command_broker import CommandBroker
from gateway.command_models import CommandRequest, CommandSource, CommandType, ModeCapability
from gateway.config import GatewaySettings
from gateway.database import GatewayDatabase
from gateway.document_service import DocumentService
from gateway.errors import GatewayError
from gateway.ipc_protocol import IpcRequest
from gateway.operation_state import OperationState
from gateway.web_auth import WebAuthService


class FakeRagPipeline:
    def __init__(self):
        self.indexed = []

    def index_file(self, file_path: str, tags=None) -> bool:
        self.indexed.append((file_path, tags))
        return True

    def ask_question(self, query: str, top_k: int = 3, filters=None) -> str:
        return f"Grounded answer for: {query} (k={top_k})"


class DirectIpcClient:
    """In-process IPC client stub routed straight to CommandBroker (sandbox-safe)."""

    def __init__(self, broker: CommandBroker):
        self.broker = broker

    def request(self, action, principal_id, payload=None):
        req = IpcRequest.parse({
            "protocol_version": "1.0",
            "action": action,
            "principal_id": principal_id,
            "payload": payload or {},
        })
        if req.action == "STATUS":
            data = self.broker.get_status()
        elif req.action == "CAPABILITIES":
            data = self.broker.get_capabilities()
        elif req.action == "OPERATION":
            receipt = self.broker.get_operation(req.prefix + req.payload["request_id"])
            if receipt is None:
                raise GatewayError("UNKNOWN_OPERATION", 404)
            data = asdict(receipt)
        elif req.action == "EVENTS":
            return self.broker.get_events(
                req.prefix,
                since_seq=req.payload.get("since_seq", 0),
                request_id=req.payload.get("request_id"),
                limit=req.payload.get("limit", 50),
            )
        else:
            data = asdict(self.broker.submit(req.command()))
        return req.public_metadata(data)


class WebGatewayTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.settings = GatewaySettings(
            host="0.0.0.0",
            port=8765,
            ipc_directory=str(self.root / "ipc"),
            credential_directory=str(self.root / "auth"),
            db_path=str(self.root / "auth/gateway.db"),
            uploads_directory=str(self.root / "uploads"),
            web_enabled=True,
            cors_origins=("https://blindassist.local", "http://localhost:8081"),
        )
        self.caps = {
            mode: ModeCapability(mode, mode != "7", cancellation_supported=(mode in {"1", "2", "3", "4", "5", "6", "9"}))
            for mode in "123456789"
        }
        self.broker = CommandBroker(self.caps)
        self.addCleanup(self.broker.close)
        self.db = GatewayDatabase(self.settings.resolved_db_path)
        self.web_auth = WebAuthService(self.db, self.settings.credential_directory)
        self.fake_rag = FakeRagPipeline()
        self.doc_service = DocumentService(
            self.db, self.settings.resolved_uploads_directory, rag_factory=lambda: self.fake_rag
        )
        self.app = create_app(
            self.settings,
            client=DirectIpcClient(self.broker),
            db=self.db,
            web_auth=self.web_auth,
            doc_service=self.doc_service,
        )
        self.http = TestClient(self.app, base_url="http://192.168.1.50:8765", client=("192.168.1.25", 50000))
        self.http.__enter__()
        self.addCleanup(self.http.__exit__, None, None, None)

    def _register_and_login(self, username="daxadmin", password="StrongPassword123"):
        reg = self.http.post("/api/v1/auth/register", json={"username": username, "password": password})
        self.assertEqual(reg.status_code, 201, reg.text)
        login = self.http.post("/api/v1/auth/login", json={"username": username, "password": password})
        self.assertEqual(login.status_code, 200, login.text)
        token = login.json()["access_token"]
        return {"Authorization": f"Bearer {token}"}, login.json()["user"]

    def test_lan_cors_and_auth_jwt_flow(self):
        # Preflight CORS works for configured origin
        pre = self.http.options(
            "/api/v1/device/status",
            headers={"Origin": "http://localhost:8081", "Access-Control-Request-Method": "GET"},
        )
        self.assertEqual(pre.status_code, 200)
        self.assertEqual(pre.headers.get("access-control-allow-origin"), "http://localhost:8081")

        # Unauthenticated protected route fails 401
        self.assertEqual(self.http.get("/api/v1/device/status").status_code, 401)

        # First user becomes admin; subsequent public register is forbidden without admin token
        headers, user = self._register_and_login()
        self.assertEqual(user["role"], "admin")
        second = self.http.post("/api/v1/auth/register", json={"username": "other", "password": "StrongPassword123"})
        self.assertEqual(second.status_code, 401)

        # Admin can inspect /auth/me and /device/status from LAN IP
        me = self.http.get("/api/v1/auth/me", headers=headers)
        self.assertEqual(me.status_code, 200)
        self.assertEqual(me.json()["auth_type"], "USER_JWT")
        status = self.http.get("/api/v1/device/status", headers=headers)
        self.assertEqual(status.status_code, 200)
        self.assertEqual(status.json()["terminal"]["terminal_state"], "IDLE")

    def test_one_time_pairing_claim_and_revocation(self):
        admin_headers, _ = self._register_and_login()
        code_resp = self.http.post(
            "/api/v1/pairing/code",
            headers=admin_headers,
            json={"device_name": "Dax iPhone", "ttl_seconds": 120},
        )
        self.assertEqual(code_resp.status_code, 201)
        code = code_resp.json()["pairing_code"]

        claim = self.http.post(
            "/api/v1/pairing/claim",
            json={"pairing_code": code, "device_name": "Dax React Native"},
        )
        self.assertEqual(claim.status_code, 201)
        device_token = claim.json()["device_token"]
        device_id = claim.json()["device_id"]

        # Code is single-use
        reuse = self.http.post(
            "/api/v1/pairing/claim",
            json={"pairing_code": code, "device_name": "Replay"},
        )
        self.assertEqual(reuse.status_code, 401)

        # Paired device works
        dev_headers = {"Authorization": f"Bearer {device_token}"}
        self.assertEqual(self.http.get("/api/v1/device/status", headers=dev_headers).status_code, 200)

        # Admin revokes paired device -> immediately returns 401
        rev = self.http.delete(f"/api/v1/pairing/devices/{device_id}", headers=admin_headers)
        self.assertEqual(rev.status_code, 200)
        self.assertEqual(self.http.get("/api/v1/device/status", headers=dev_headers).status_code, 401)

    def test_structured_mode_parameters_events_privacy_and_history(self):
        headers, user = self._register_and_login()
        # Submit Mode 3 with prompt & detailed
        resp = self.http.post(
            "/api/v1/commands",
            headers=headers,
            json={
                "request_id": "ask-1",
                "command_type": "START_MODE",
                "parameters": {"mode": "3", "prompt": "Explain photosynthesis", "detailed": True},
            },
        )
        self.assertEqual(resp.status_code, 202)

        # Invalid parameters on wrong mode rejected 422 without echo
        bad = self.http.post(
            "/api/v1/commands",
            headers=headers,
            json={
                "request_id": "bad-1",
                "command_type": "START_MODE",
                "parameters": {"mode": "1", "prompt": "SECRET_ECHO"},
            },
        )
        self.assertEqual(bad.status_code, 422)
        self.assertNotIn("SECRET_ECHO", bad.text)

        # Owner claims & publishes both public and private results
        req = self.broker.take_next()
        self.assertEqual(req.parameters["prompt"], "Explain photosynthesis")
        self.broker.publish_event(
            req.request_id, "RESULT", mode="3",
            data={"answer": "Plants convert light into chemical energy."}, is_private=False
        )
        self.broker.publish_event(
            req.request_id, "RESULT", mode="3",
            data={"answer": "CONFIDENTIAL_OCR_TEXT"}, is_private=True
        )
        self.broker.finish(req.request_id, OperationState.COMPLETED)

        events_resp = self.http.get("/api/v1/events?since_seq=0", headers=headers)
        self.assertEqual(events_resp.status_code, 200)
        events = events_resp.json()["events"]
        self.assertTrue(any(e["event_type"] == "RESULT" and "photosynthesis" not in e["data"].get("answer", "")
                            and "Plants convert" in e["data"].get("answer", "") for e in events))
        # Private event must never contain confidential text
        self.assertNotIn("CONFIDENTIAL_OCR_TEXT", events_resp.text)
        self.assertTrue(any(e["data"].get("redacted") is True for e in events))

        # SQLite history recorded
        hist = self.http.get("/api/v1/history", headers=headers)
        self.assertEqual(hist.status_code, 200)
        self.assertEqual(hist.json()["commands"][0]["request_id"], "ask-1")

    def test_active_cancellation_and_physical_priority(self):
        headers, _ = self._register_and_login()
        resp = self.http.post(
            "/api/v1/commands",
            headers=headers,
            json={"request_id": "ocr-run", "command_type": "START_MODE", "parameters": {"mode": "1", "lang": "eng"}},
        )
        self.assertEqual(resp.status_code, 202)
        req = self.broker.take_next()
        cancel_resp = self.http.post(
            "/api/v1/commands/ocr-run/cancel",
            headers=headers,
            json={"request_id": "cancel-ocr"},
        )
        self.assertEqual(cancel_resp.status_code, 200)
        self.assertEqual(cancel_resp.json()["command"]["data"]["target_state"], "CANCEL_REQUESTED")
        self.assertTrue(self.broker.cancellation_event(req.request_id).is_set())
        self.broker.finish(req.request_id, OperationState.CANCELLED)

        # Physical input still displaces pending web request when queue is bounded
        small_broker = CommandBroker(self.caps, max_pending=1, max_records=8)
        self.addCleanup(small_broker.close)
        small_broker.submit(CommandRequest("gw:1234:web-1", CommandType.START_MODE,
                                           CommandSource.FUTURE_MOBILE_REQUEST, {"mode": "1"}))
        phys = small_broker.submit(CommandRequest("phys-1", CommandType.START_MODE,
                                                  CommandSource.PHYSICAL_INPUT, {"mode": "6"}))
        self.assertEqual(phys.state, OperationState.PENDING)
        self.assertEqual(small_broker.get_operation("gw:1234:web-1").error_code, "PHYSICAL_PRIORITY")

    def test_document_upload_list_delete_and_rag_ask(self):
        headers, _ = self._register_and_login()
        upload = self.http.post(
            "/api/v1/documents",
            headers=headers,
            files={"file": ("../chapter1.md", b"# Chapter 1\nLight travels in straight lines.", "text/markdown")},
            data={"standard": "8", "subject": "science"},
        )
        self.assertEqual(upload.status_code, 201, upload.text)
        doc = upload.json()["document"]
        self.assertEqual(doc["filename"], "chapter1.md")
        self.assertEqual(doc["status"], "INDEXED")
        self.assertEqual(len(self.fake_rag.indexed), 1)

        # Unsupported file suffix rejected 415
        bad_file = self.http.post(
            "/api/v1/documents",
            headers=headers,
            files={"file": ("malware.exe", b"MZ", "application/octet-stream")},
        )
        self.assertEqual(bad_file.status_code, 415)

        listing = self.http.get("/api/v1/documents", headers=headers)
        self.assertEqual(listing.status_code, 200)
        self.assertEqual(len(listing.json()["documents"]), 1)

        rag = self.http.post("/api/v1/rag/ask", headers=headers, json={"query": "How does light travel?", "top_k": 2})
        self.assertEqual(rag.status_code, 200)
        self.assertIn("How does light travel?", rag.json()["answer"])

        deleted = self.http.delete(f"/api/v1/documents/{doc['doc_id']}", headers=headers)
        self.assertEqual(deleted.status_code, 200)
        self.assertEqual(len(self.http.get("/api/v1/documents", headers=headers).json()["documents"]), 0)

    def test_websocket_streaming_submit_and_cancel(self):
        headers, _ = self._register_and_login()
        token = headers["Authorization"].split(" ", 1)[1]
        with self.http.websocket_connect(f"/api/v1/ws?token={token}") as ws:
            first = ws.receive_json()
            self.assertEqual(first["type"], "status")
            self.assertEqual(first["terminal"]["terminal_state"], "IDLE")

            ws.send_json({"action": "ping"})
            while True:
                msg = ws.receive_json()
                if msg["type"] == "pong":
                    break

            ws.send_json({
                "action": "submit",
                "payload": {
                    "request_id": "ws-math-1",
                    "command_type": "START_MODE",
                    "parameters": {"mode": "9", "problem": "2 PLUS 2"},
                },
            })
            cmd_ack = ws.receive_json()
            while cmd_ack["type"] != "command":
                cmd_ack = ws.receive_json()
            self.assertEqual(cmd_ack["command"]["state"], "PENDING")

            req = self.broker.take_next()
            self.broker.publish_event(req.request_id, "RESULT", mode="9", data={"spoken": "4"})
            self.broker.finish(req.request_id, OperationState.COMPLETED)

            seen_result = False
            for _ in range(10):
                msg = ws.receive_json()
                if msg.get("type") == "event" and msg["event"]["event_type"] == "RESULT":
                    self.assertEqual(msg["event"]["data"]["spoken"], "4")
                    seen_result = True
                    break
            self.assertTrue(seen_result)


if __name__ == "__main__":
    unittest.main()
