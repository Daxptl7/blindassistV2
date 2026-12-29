#!/usr/bin/env python3
"""Standby Pico W listener (Service 3): waits for Button 3 3s hold (HOLD_3S)
or triple-click Button 3 (RAW:3 x3), releases /dev/ttyACM* cleanly, launches
main.py with BLINDASSIST_IPC_ENABLED=1, and re-arms once main.py exits.
"""
from collections import deque
import os
from pathlib import Path
import signal
import subprocess
import sys
import time

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from modules.morse_serial import _open_pico_serial, find_pico_port  # noqa: E402

_STOP = False


def _handle_signal(_signum, _frame):
    global _STOP
    _STOP = True


def _wait_for_launch_trigger():
    """Open the Pico exclusively until HOLD_3S or 3 quick RAW:3 clicks arrive."""
    while not _STOP:
        ser = None
        try:
            port = find_pico_port()
            ser = _open_pico_serial(port, 115200)
            print(f"[standby] Armed on {port}. Hold Button 3 for 3s (or 3x click Button 3) to start BlindAssist.", flush=True)
            clicks = deque(maxlen=3)
            while not _STOP:
                raw = ser.readline()
                if not raw:
                    continue
                line = raw.decode("utf-8", errors="ignore").strip()
                if not line:
                    continue
                if line == "HOLD_3S":
                    print("[standby] HOLD_3S received — handing off Pico port to main.py.", flush=True)
                    return True
                if line == "RAW:3":
                    now = time.monotonic()
                    clicks.append(now)
                    if len(clicks) == 3 and (now - clicks[0]) <= 2.5:
                        print("[standby] Triple Button 3 press received — handing off Pico port to main.py.", flush=True)
                        return True
        except Exception as err:
            print(f"[standby] Waiting for Pico W ({err}); retrying in 2s...", flush=True)
            time.sleep(2.0)
        finally:
            if ser is not None:
                try:
                    ser.close()
                except Exception:
                    pass
    return False


def main():
    signal.signal(signal.SIGTERM, _handle_signal)
    signal.signal(signal.SIGINT, _handle_signal)

    main_py = ROOT_DIR / "main.py"
    while not _STOP:
        if not _wait_for_launch_trigger() or _STOP:
            break

        # Brief pause guarantees kernel releases the exclusive TTY lock before main.py opens it.
        time.sleep(0.35)
        env = os.environ.copy()
        env["BLINDASSIST_IPC_ENABLED"] = "1"
        env["PYTHONUNBUFFERED"] = "1"

        print("[standby] Launching main.py with BLINDASSIST_IPC_ENABLED=1...", flush=True)
        proc = subprocess.Popen(
            [sys.executable, str(main_py)],
            cwd=str(ROOT_DIR),
            env=env,
        )
        while proc.poll() is None:
            if _STOP:
                proc.terminate()
                try:
                    proc.wait(timeout=10)
                except subprocess.TimeoutExpired:
                    proc.kill()
                break
            time.sleep(0.4)

        print(f"[standby] main.py exited (code={proc.returncode}). Re-arming standby in 1.5s...", flush=True)
        time.sleep(1.5)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
