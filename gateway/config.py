"""Hardware-free local settings and restrictive filesystem checks."""
from dataclasses import dataclass
import ipaddress
import json
import math
import os
from pathlib import Path
import stat

from .errors import GatewayError


def private_directory(path, *, create=False):
    path = Path(path)
    if create:
        path.mkdir(mode=0o700, parents=True, exist_ok=True)
    info = path.lstat()
    if (not stat.S_ISDIR(info.st_mode) or info.st_uid != os.getuid()
            or stat.S_IMODE(info.st_mode) != 0o700):
        raise GatewayError("INSECURE_DIRECTORY", 503)
    return path


@dataclass(frozen=True)
class GatewaySettings:
    host: str = "127.0.0.1"
    port: int = 8765
    ipc_directory: str = f"/tmp/blindassist-ipc-{os.getuid()}"
    credential_directory: str = str(Path(__file__).resolve().parents[1] / "runtime/mobile-gateway")
    ipc_timeout: float = 2.0
    body_timeout: float = 2.0
    max_connections: int = 8
    max_body_bytes: int = 4096
    web_enabled: bool = False
    cors_origins: tuple[str, ...] = ()
    ssl_certfile: str | None = None
    ssl_keyfile: str | None = None
    db_path: str | None = None
    uploads_directory: str | None = None
    max_upload_bytes: int = 5 * 1024 * 1024

    def __post_init__(self):
        try:
            if type(self.web_enabled) is not bool:
                raise ValueError
            addr = ipaddress.ip_address(self.host)
            if not self.web_enabled and not addr.is_loopback:
                raise ValueError
            if type(self.port) is not int or not 1 <= self.port <= 65535:
                raise ValueError
            for value in (self.ipc_timeout, self.body_timeout):
                if isinstance(value, bool) or not math.isfinite(value) or not 0.05 <= value <= 30:
                    raise ValueError
            if type(self.max_connections) is not int or not 1 <= self.max_connections <= 64:
                raise ValueError
            if type(self.max_body_bytes) is not int or not 256 <= self.max_body_bytes <= 4096:
                raise ValueError
            if type(self.max_upload_bytes) is not int or not 1024 <= self.max_upload_bytes <= 20 * 1024 * 1024:
                raise ValueError
            for path in (self.ipc_directory, self.credential_directory):
                if not isinstance(path, str) or not Path(path).is_absolute():
                    raise ValueError
            if len(os.fsencode(self.socket_path)) > 100:
                raise ValueError
            if isinstance(self.cors_origins, list):
                object.__setattr__(self, "cors_origins", tuple(self.cors_origins))
            if not isinstance(self.cors_origins, tuple) or any(
                    not isinstance(origin, str) or not origin.strip() for origin in self.cors_origins):
                raise ValueError
            if (self.ssl_certfile is None) != (self.ssl_keyfile is None):
                raise ValueError
            for opt_path in (self.ssl_certfile, self.ssl_keyfile, self.db_path, self.uploads_directory):
                if opt_path is not None and (not isinstance(opt_path, str) or not Path(opt_path).is_absolute()):
                    raise ValueError
        except (ValueError, TypeError):
            raise GatewayError("INVALID_SETTINGS") from None

    @property
    def socket_path(self):
        return str(Path(self.ipc_directory) / "terminal.sock")

    @property
    def resolved_db_path(self):
        return self.db_path or str(Path(self.credential_directory) / "gateway.db")

    @property
    def resolved_uploads_directory(self):
        return self.uploads_directory or str(Path(__file__).resolve().parents[1] / "data/uploads")

    @classmethod
    def load(cls, filename=None):
        values = {}
        if filename:
            try:
                content = Path(filename).read_bytes()
                if len(content) > 16384:
                    raise ValueError
                values = json.loads(content)
                if not isinstance(values, dict):
                    raise ValueError
            except (OSError, ValueError):
                raise GatewayError("INVALID_SETTINGS") from None
        for key in ("host", "port", "ipc_directory", "credential_directory",
                    "ssl_certfile", "ssl_keyfile", "db_path", "uploads_directory"):
            value = os.environ.get("BLINDASSIST_" + key.upper())
            if value is not None:
                if key == "port":
                    try:
                        value = int(value)
                    except ValueError:
                        raise GatewayError("INVALID_SETTINGS") from None
                values[key] = value
        web_env = os.environ.get("BLINDASSIST_WEB_ENABLED")
        if web_env is not None:
            values["web_enabled"] = web_env.strip().lower() in {"1", "true", "yes"}
        cors_env = os.environ.get("BLINDASSIST_CORS_ORIGINS")
        if cors_env is not None:
            values["cors_origins"] = tuple(item.strip() for item in cors_env.split(",") if item.strip())
        try:
            return cls(**values)
        except TypeError:
            raise GatewayError("INVALID_SETTINGS") from None
