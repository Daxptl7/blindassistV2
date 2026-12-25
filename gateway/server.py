"""Explicit standalone entry point; never imports the terminal orchestrator."""
import argparse
from dataclasses import replace
import os
import sys

from .authentication import CredentialStore
from .config import GatewaySettings
from .errors import GatewayError


def main(argv=None):
    parser = argparse.ArgumentParser(description="BlindAssist loopback and local Wi-Fi gateway")
    parser.add_argument("--settings", help="Gateway-only JSON settings file")
    parser.add_argument("--web", action="store_true", help="Enable local Wi-Fi web/React Native API, DB, CORS, and WebSockets")
    parser.add_argument("--host", help="Override bind host (e.g. 0.0.0.0 when --web is set)")
    parser.add_argument("--port", type=int, help="Override bind port")
    parser.add_argument("--cors-origin", action="append", dest="cors_origins", help="Allowed CORS origin (repeatable)")
    parser.add_argument("--ssl-certfile", help="Path to TLS certificate PEM for HTTPS/WSS")
    parser.add_argument("--ssl-keyfile", help="Path to TLS private key PEM for HTTPS/WSS")
    provisioning = parser.add_mutually_exclusive_group()
    provisioning.add_argument("--init-credentials", action="store_true")
    provisioning.add_argument("--rotate-credentials", action="store_true")
    provisioning.add_argument("--pair-code", action="store_true", help="Generate a one-time pairing code for a phone/browser")
    provisioning.add_argument("--create-admin", metavar="USERNAME", help="Create an admin user (reads password from BLINDASSIST_ADMIN_PASSWORD or stdin)")
    args = parser.parse_args(argv)
    try:
        settings = GatewaySettings.load(args.settings)
        overrides = {}
        if args.web:
            overrides["web_enabled"] = True
            if not args.host and settings.host == "127.0.0.1":
                overrides["host"] = "0.0.0.0"
        if args.host:
            overrides["host"] = args.host
        if args.port:
            overrides["port"] = args.port
        if args.cors_origins:
            overrides["cors_origins"] = tuple(args.cors_origins)
        if args.ssl_certfile:
            overrides["ssl_certfile"] = args.ssl_certfile
        if args.ssl_keyfile:
            overrides["ssl_keyfile"] = args.ssl_keyfile
        if overrides:
            settings = replace(settings, **overrides)

        store = CredentialStore(settings.credential_directory)
        if args.init_credentials or args.rotate_credentials:
            store.provision(rotate=args.rotate_credentials)
            print("Local credential provisioned in the configured private directory; no secret printed.")
            return 0
        if args.pair_code:
            from .database import GatewayDatabase
            from .web_auth import WebAuthService
            db = GatewayDatabase(settings.resolved_db_path)
            auth = WebAuthService(db, settings.credential_directory, local_store=store)
            issued = auth.generate_pairing_code(device_name="Companion App")
            print(f"One-time pairing code (valid {issued['expires_in']}s): {issued['pairing_code']}")
            return 0
        if args.create_admin:
            import getpass
            from .database import GatewayDatabase
            from .web_auth import WebAuthService
            password = os.environ.get("BLINDASSIST_ADMIN_PASSWORD") or getpass.getpass("Admin password (min 8 chars): ")
            if len(password) < 8:
                print("INVALID_PASSWORD", file=sys.stderr)
                return 1
            db = GatewayDatabase(settings.resolved_db_path)
            auth = WebAuthService(db, settings.credential_directory, local_store=store)
            user = auth.register_user(args.create_admin, password, role="admin")
            print(f"Created admin user '{user['username']}' (principal_id={user['principal_id']}).")
            return 0

        if not settings.web_enabled:
            store._read()  # Fail closed in loopback-only mode rather than silently running without a credential.

        import uvicorn
        from .api import create_app
        run_kwargs = dict(
            host=settings.host,
            port=settings.port,
            access_log=False,
            proxy_headers=settings.web_enabled,
            server_header=False,
            ws="websockets" if settings.web_enabled else "none",
            workers=1,
            limit_concurrency=settings.max_connections + 2,
            backlog=16,
            timeout_keep_alive=2,
            timeout_graceful_shutdown=5,
            h11_max_incomplete_event_size=16384,
        )
        if settings.ssl_certfile and settings.ssl_keyfile:
            run_kwargs["ssl_certfile"] = settings.ssl_certfile
            run_kwargs["ssl_keyfile"] = settings.ssl_keyfile
        uvicorn.run(create_app(settings, store=store), **run_kwargs)
        return 0
    except GatewayError as error:
        print(error.code, file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
