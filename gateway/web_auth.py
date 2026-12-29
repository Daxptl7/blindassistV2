"""User JWT login, password hashing, and one-time LAN device pairing."""
from dataclasses import dataclass
import hashlib
import os
from pathlib import Path
import secrets
import sqlite3
import stat
import time

import bcrypt
import jwt

from .authentication import COMMANDS, CredentialStore, Principal
from .config import private_directory
from .database import GatewayDatabase
from .errors import GatewayError

_PAIRING_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"


@dataclass(frozen=True)
class WebIdentity:
    principal: Principal
    auth_type: str  # "USER_JWT" | "PAIRED_DEVICE" | "LOCAL_BEARER"
    role: str = "device"
    user_id: int | None = None
    username: str | None = None
    device_id: str | None = None


class WebAuthService:
    """Manages bcrypt users, HS256 JWTs, one-time pairing codes, and legacy local bearer."""

    def __init__(self, db: GatewayDatabase, credential_directory: str | Path,
                 local_store: CredentialStore | None = None, *, jwt_ttl_seconds: int = 86400):
        self.db = db
        self.directory = Path(credential_directory)
        self.local_store = local_store
        self.jwt_ttl_seconds = jwt_ttl_seconds
        self._jwt_secret_path = self.directory / "jwt_secret.key"

    def _jwt_secret(self) -> str:
        env_secret = os.environ.get("BLINDASSIST_JWT_SECRET")
        if env_secret and len(env_secret) >= 32:
            return env_secret
        private_directory(self.directory, create=True)
        if not self._jwt_secret_path.exists():
            secret = secrets.token_urlsafe(48)
            fd = os.open(self._jwt_secret_path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
            with os.fdopen(fd, "w", encoding="utf-8") as stream:
                stream.write(secret)
                stream.flush()
                os.fsync(stream.fileno())
            return secret
        info = self._jwt_secret_path.lstat()
        if (not stat.S_ISREG(info.st_mode) or info.st_uid != os.getuid()
                or stat.S_IMODE(info.st_mode) != 0o600):
            raise GatewayError("CREDENTIAL_UNAVAILABLE", 503)
        return self._jwt_secret_path.read_text(encoding="utf-8").strip()

    @staticmethod
    def _hash_password(password: str) -> str:
        return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")

    @staticmethod
    def _verify_password(password: str, password_hash: str) -> bool:
        try:
            return bcrypt.checkpw(password.encode("utf-8"), password_hash.encode("utf-8"))
        except ValueError:
            return False

    @staticmethod
    def _hash_token(token: str) -> str:
        return hashlib.sha256(token.encode("utf-8")).hexdigest()

    def register_user(self, username: str, password: str, *, role: str = "user") -> dict:
        principal_id = secrets.token_hex(8)
        password_hash = self._hash_password(password)
        try:
            return self.db.create_user(username, password_hash, principal_id, role=role)
        except sqlite3.IntegrityError:
            raise GatewayError("USERNAME_TAKEN", 409) from None

    def login(self, username: str, password: str) -> dict:
        user = self.db.get_user_by_username(username)
        if not user or not user["is_active"] or not self._verify_password(password, user["password_hash"]):
            raise GatewayError("UNAUTHORIZED", 401)
        now = int(time.time())
        payload = {
            "sub": str(user["id"]),
            "username": user["username"],
            "principal_id": user["principal_id"],
            "role": user["role"],
            "iat": now,
            "exp": now + self.jwt_ttl_seconds,
        }
        token = jwt.encode(payload, self._jwt_secret(), algorithm="HS256")
        return {
            "access_token": token,
            "token_type": "bearer",
            "expires_in": self.jwt_ttl_seconds,
            "user": {
                "id": user["id"],
                "username": user["username"],
                "principal_id": user["principal_id"],
                "role": user["role"],
            },
        }

    def generate_pairing_code(self, device_name: str = "Companion Device",
                              created_by: int | None = None, ttl_seconds: int = 300) -> dict:
        code = "".join(secrets.choice(_PAIRING_ALPHABET) for _ in range(8))
        expires_at = time.time() + ttl_seconds
        self.db.create_pairing_code(self._hash_token(code), device_name, created_by, expires_at)
        return {
            "pairing_code": code,
            "device_name": device_name,
            "expires_at": expires_at,
            "expires_in": ttl_seconds,
        }

    def claim_pairing_code(self, pairing_code: str, device_name: str) -> dict:
        normalized = pairing_code.strip().upper()
        device_id = secrets.token_hex(8)
        raw_token = "dt_" + secrets.token_urlsafe(32)
        allowed_commands = sorted(COMMANDS)
        allowed_modes = list("123456789")
        claimed = self.db.claim_pairing_code(
            self._hash_token(normalized),
            device_id,
            device_name,
            self._hash_token(raw_token),
            allowed_commands,
            allowed_modes,
        )
        if claimed is None:
            raise GatewayError("INVALID_PAIRING_CODE", 401)
        return {
            "device_token": raw_token,
            "token_type": "bearer",
            **claimed,
        }

    def authenticate_token(self, token: str) -> WebIdentity:
        if not token or len(token) > 1024:
            raise GatewayError("UNAUTHORIZED", 401)
        if token.startswith("dt_"):
            device = self.db.get_paired_device_by_token_hash(self._hash_token(token))
            if device is None:
                raise GatewayError("UNAUTHORIZED", 401)
            allowed = frozenset(device["allowed_commands"]) | (
                {"SHUTDOWN_TERMINAL"} if "CANCEL_OPERATION" in device["allowed_commands"] else frozenset()
            )
            principal = Principal(
                device["device_id"],
                allowed,
                frozenset(device["allowed_modes"]),
            )
            return WebIdentity(
                principal=principal,
                auth_type="PAIRED_DEVICE",
                role="device",
                user_id=device.get("user_id"),
                device_id=device["device_id"],
            )
        if token.count(".") == 2:
            try:
                claims = jwt.decode(token, self._jwt_secret(), algorithms=["HS256"])
                user_id = int(claims["sub"])
                user = self.db.get_user_by_id(user_id)
                if not user or not user["is_active"]:
                    raise GatewayError("UNAUTHORIZED", 401)
                principal = Principal(
                    user["principal_id"],
                    COMMANDS,
                    frozenset("123456789"),
                )
                return WebIdentity(
                    principal=principal,
                    auth_type="USER_JWT",
                    role=user["role"],
                    user_id=user["id"],
                    username=user["username"],
                )
            except (jwt.PyJWTError, ValueError, KeyError, TypeError):
                raise GatewayError("UNAUTHORIZED", 401) from None
        if self.local_store is not None:
            try:
                principal = self.local_store.authenticate([(b"authorization", f"Bearer {token}".encode("ascii"))])
                return WebIdentity(principal=principal, auth_type="LOCAL_BEARER", role="admin")
            except UnicodeEncodeError:
                raise GatewayError("UNAUTHORIZED", 401) from None
        raise GatewayError("UNAUTHORIZED", 401)

    def authenticate_headers(self, headers) -> WebIdentity:
        values = [value for key, value in headers if key.lower() == b"authorization"]
        if len(values) != 1 or len(values[0]) > 1200:
            raise GatewayError("UNAUTHORIZED", 401)
        try:
            scheme, token = values[0].decode("ascii").split(" ", 1)
        except (ValueError, UnicodeError):
            raise GatewayError("UNAUTHORIZED", 401) from None
        if scheme.lower() != "bearer" or not token or " " in token:
            raise GatewayError("UNAUTHORIZED", 401)
        return self.authenticate_token(token)
