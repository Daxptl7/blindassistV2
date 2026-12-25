"""SQLite persistence for users, paired devices, RAG documents, and command metadata."""
from contextlib import contextmanager
import json
from pathlib import Path
import sqlite3
import threading
import time


class GatewayDatabase:
    """Thread-safe SQLite store for local Wi-Fi gateway state (never stores PRIVATE content)."""

    def __init__(self, db_path: str | Path):
        self.path = Path(db_path)
        self.path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
        self._lock = threading.Lock()
        self._init_schema()

    @contextmanager
    def _connect(self):
        conn = sqlite3.connect(self.path, timeout=10.0, check_same_thread=False)
        conn.row_factory = sqlite3.Row
        try:
            conn.execute("PRAGMA journal_mode=WAL")
            conn.execute("PRAGMA foreign_keys=ON")
            with conn:
                yield conn
        finally:
            conn.close()

    def _init_schema(self):
        with self._lock, self._connect() as conn:
            conn.executescript("""
                CREATE TABLE IF NOT EXISTS users (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    username TEXT NOT NULL UNIQUE,
                    password_hash TEXT NOT NULL,
                    principal_id TEXT NOT NULL UNIQUE,
                    role TEXT NOT NULL DEFAULT 'user',
                    is_active INTEGER NOT NULL DEFAULT 1,
                    created_at REAL NOT NULL
                );
                CREATE TABLE IF NOT EXISTS pairing_codes (
                    code_hash TEXT PRIMARY KEY,
                    device_name TEXT NOT NULL,
                    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
                    expires_at REAL NOT NULL,
                    used_at REAL
                );
                CREATE TABLE IF NOT EXISTS paired_devices (
                    device_id TEXT PRIMARY KEY,
                    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
                    device_name TEXT NOT NULL,
                    token_hash TEXT NOT NULL UNIQUE,
                    allowed_commands TEXT NOT NULL,
                    allowed_modes TEXT NOT NULL,
                    revoked_at REAL,
                    created_at REAL NOT NULL,
                    last_seen_at REAL
                );
                CREATE TABLE IF NOT EXISTS documents (
                    doc_id TEXT PRIMARY KEY,
                    filename TEXT NOT NULL,
                    suffix TEXT NOT NULL,
                    size_bytes INTEGER NOT NULL,
                    stored_path TEXT NOT NULL,
                    tags_json TEXT NOT NULL,
                    status TEXT NOT NULL,
                    uploaded_by TEXT NOT NULL,
                    created_at REAL NOT NULL
                );
                CREATE TABLE IF NOT EXISTS command_history (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    principal_id TEXT NOT NULL,
                    request_id TEXT NOT NULL,
                    command_type TEXT NOT NULL,
                    mode TEXT,
                    state TEXT NOT NULL,
                    error_code TEXT,
                    created_at REAL NOT NULL,
                    updated_at REAL NOT NULL,
                    UNIQUE(principal_id, request_id)
                );
            """)

    def user_count(self) -> int:
        with self._lock, self._connect() as conn:
            row = conn.execute("SELECT COUNT(*) AS cnt FROM users").fetchone()
            return int(row["cnt"])

    def create_user(self, username: str, password_hash: str, principal_id: str, role: str = "user") -> dict:
        now = time.time()
        with self._lock, self._connect() as conn:
            cur = conn.execute(
                "INSERT INTO users (username, password_hash, principal_id, role, is_active, created_at) "
                "VALUES (?, ?, ?, ?, 1, ?)",
                (username, password_hash, principal_id, role, now),
            )
            return {
                "id": cur.lastrowid,
                "username": username,
                "principal_id": principal_id,
                "role": role,
                "is_active": True,
                "created_at": now,
            }

    def get_user_by_username(self, username: str) -> dict | None:
        with self._lock, self._connect() as conn:
            row = conn.execute("SELECT * FROM users WHERE username = ?", (username,)).fetchone()
            return dict(row) if row else None

    def get_user_by_id(self, user_id: int) -> dict | None:
        with self._lock, self._connect() as conn:
            row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
            return dict(row) if row else None

    def create_pairing_code(self, code_hash: str, device_name: str, created_by: int | None, expires_at: float):
        with self._lock, self._connect() as conn:
            conn.execute(
                "INSERT INTO pairing_codes (code_hash, device_name, created_by, expires_at, used_at) "
                "VALUES (?, ?, ?, ?, NULL)",
                (code_hash, device_name, created_by, expires_at),
            )

    def claim_pairing_code(self, code_hash: str, device_id: str, device_name: str, token_hash: str,
                           allowed_commands: list[str], allowed_modes: list[str]) -> dict | None:
        now = time.time()
        with self._lock, self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM pairing_codes WHERE code_hash = ?", (code_hash,)
            ).fetchone()
            if not row or row["used_at"] is not None or row["expires_at"] < now:
                return None
            conn.execute("UPDATE pairing_codes SET used_at = ? WHERE code_hash = ?", (now, code_hash))
            conn.execute(
                "INSERT INTO paired_devices (device_id, user_id, device_name, token_hash, "
                "allowed_commands, allowed_modes, revoked_at, created_at, last_seen_at) "
                "VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?)",
                (
                    device_id,
                    row["created_by"],
                    device_name or row["device_name"],
                    token_hash,
                    json.dumps(allowed_commands),
                    json.dumps(allowed_modes),
                    now,
                    now,
                ),
            )
            return {
                "device_id": device_id,
                "device_name": device_name or row["device_name"],
                "allowed_commands": allowed_commands,
                "allowed_modes": allowed_modes,
                "created_at": now,
            }

    def get_paired_device_by_token_hash(self, token_hash: str) -> dict | None:
        now = time.time()
        with self._lock, self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM paired_devices WHERE token_hash = ? AND revoked_at IS NULL",
                (token_hash,),
            ).fetchone()
            if not row:
                return None
            conn.execute("UPDATE paired_devices SET last_seen_at = ? WHERE device_id = ?", (now, row["device_id"]))
            result = dict(row)
            result["allowed_commands"] = json.loads(result["allowed_commands"])
            result["allowed_modes"] = json.loads(result["allowed_modes"])
            return result

    def list_paired_devices(self) -> list[dict]:
        with self._lock, self._connect() as conn:
            rows = conn.execute(
                "SELECT device_id, user_id, device_name, allowed_commands, allowed_modes, "
                "revoked_at, created_at, last_seen_at FROM paired_devices ORDER BY created_at DESC"
            ).fetchall()
            out = []
            for row in rows:
                item = dict(row)
                item["allowed_commands"] = json.loads(item["allowed_commands"])
                item["allowed_modes"] = json.loads(item["allowed_modes"])
                out.append(item)
            return out

    def revoke_paired_device(self, device_id: str) -> bool:
        now = time.time()
        with self._lock, self._connect() as conn:
            cur = conn.execute(
                "UPDATE paired_devices SET revoked_at = ? WHERE device_id = ? AND revoked_at IS NULL",
                (now, device_id),
            )
            return cur.rowcount > 0

    def upsert_document(self, doc_id: str, filename: str, suffix: str, size_bytes: int,
                        stored_path: str, tags: dict, status: str, uploaded_by: str) -> dict:
        now = time.time()
        with self._lock, self._connect() as conn:
            conn.execute(
                "INSERT INTO documents (doc_id, filename, suffix, size_bytes, stored_path, tags_json, "
                "status, uploaded_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) "
                "ON CONFLICT(doc_id) DO UPDATE SET status=excluded.status, tags_json=excluded.tags_json",
                (doc_id, filename, suffix, size_bytes, stored_path, json.dumps(tags), status, uploaded_by, now),
            )
            return {
                "doc_id": doc_id,
                "filename": filename,
                "suffix": suffix,
                "size_bytes": size_bytes,
                "tags": tags,
                "status": status,
                "uploaded_by": uploaded_by,
                "created_at": now,
            }

    def list_documents(self) -> list[dict]:
        with self._lock, self._connect() as conn:
            rows = conn.execute(
                "SELECT doc_id, filename, suffix, size_bytes, tags_json, status, uploaded_by, created_at "
                "FROM documents WHERE status != 'DELETED' ORDER BY created_at DESC"
            ).fetchall()
            out = []
            for row in rows:
                item = dict(row)
                item["tags"] = json.loads(item.pop("tags_json"))
                out.append(item)
            return out

    def get_document(self, doc_id: str) -> dict | None:
        with self._lock, self._connect() as conn:
            row = conn.execute("SELECT * FROM documents WHERE doc_id = ? AND status != 'DELETED'", (doc_id,)).fetchone()
            if not row:
                return None
            item = dict(row)
            item["tags"] = json.loads(item.pop("tags_json"))
            return item

    def delete_document(self, doc_id: str) -> dict | None:
        with self._lock, self._connect() as conn:
            row = conn.execute("SELECT * FROM documents WHERE doc_id = ? AND status != 'DELETED'", (doc_id,)).fetchone()
            if not row:
                return None
            conn.execute("UPDATE documents SET status = 'DELETED' WHERE doc_id = ?", (doc_id,))
            return dict(row)

    def record_command(self, principal_id: str, request_id: str, command_type: str,
                       mode: str | None, state: str, error_code: str | None = None):
        now = time.time()
        with self._lock, self._connect() as conn:
            conn.execute(
                "INSERT INTO command_history (principal_id, request_id, command_type, mode, state, "
                "error_code, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) "
                "ON CONFLICT(principal_id, request_id) DO UPDATE SET "
                "state=excluded.state, error_code=excluded.error_code, updated_at=excluded.updated_at",
                (principal_id, request_id, command_type, mode, state, error_code, now, now),
            )

    def list_command_history(self, principal_id: str, limit: int = 50) -> list[dict]:
        with self._lock, self._connect() as conn:
            rows = conn.execute(
                "SELECT request_id, command_type, mode, state, error_code, created_at, updated_at "
                "FROM command_history WHERE principal_id = ? ORDER BY updated_at DESC LIMIT ?",
                (principal_id, limit),
            ).fetchall()
            return [dict(row) for row in rows]
