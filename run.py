"""Run the whole application — API and web page — with one command.

    py run.py

Starts the Flask API on :5000 and the Vite dev server on :5173, waits until both
answer, prints the URL, and streams both logs into this one window with a prefix
so you can see which side said what.

Ctrl+C stops both. Closing this window stops both. That is the point: run them
separately and it is easy to end up with one alive and the other dead, which
looks like the app randomly failing — an empty country dropdown and a Process
button that errors are both just the API not being there.
"""
import os
import re
import sys
import time
import shutil
import socket
import pathlib
import argparse
import threading
import subprocess

ROOT = pathlib.Path(__file__).resolve().parent
FRONTEND = ROOT / "frontend"

API_PORT = 5000
WEB_PORT = 5173
WINDOWS = os.name == "nt"

# ANSI colours, so two interleaved logs stay readable
DIM, RED, GREEN, CYAN, MAGENTA, RESET = (
    "\033[2m", "\033[31m", "\033[32m", "\033[36m", "\033[35m", "\033[0m")


def port_busy(port):
    """Is anything listening on this port, over IPv4 or IPv6?

    Both families matter: the API binds 127.0.0.1 while Vite binds ::1, so a
    check against one address alone reports a perfectly healthy server as down.
    """
    try:
        addrs = socket.getaddrinfo("localhost", port, proto=socket.IPPROTO_TCP)
    except socket.gaierror:
        addrs = [(socket.AF_INET, socket.SOCK_STREAM, 0, "", ("127.0.0.1", port))]
    for family, socktype, proto, _canon, addr in addrs:
        with socket.socket(family, socktype, proto) as s:
            s.settimeout(0.4)
            if s.connect_ex(addr) == 0:
                return True
    return False


def pids_on(port):
    """Every process listening on `port` — used to clear a port and to stop."""
    found = set()
    if WINDOWS:
        out = subprocess.run(["netstat", "-ano", "-p", "tcp"],
                             capture_output=True, text=True).stdout
        for line in out.splitlines():
            parts = line.split()
            if len(parts) >= 5 and parts[3].upper() == "LISTENING" \
                    and re.search(rf"[:\]]{port}$", parts[1]):
                found.add(int(parts[-1]))
    else:
        out = subprocess.run(["lsof", "-ti", f"tcp:{port}", "-sTCP:LISTEN"],
                             capture_output=True, text=True).stdout
        found = {int(p) for p in out.split()}
    return found


def kill_pid(pid):
    if WINDOWS:
        subprocess.run(["taskkill", "/PID", str(pid), "/T", "/F"], capture_output=True)
    else:
        subprocess.run(["kill", "-9", str(pid)], capture_output=True)


def wait_for(port, timeout=90):
    deadline = time.time() + timeout
    while time.time() < deadline:
        if port_busy(port):
            return True
        time.sleep(0.3)
    return False


def stream(proc, label, colour):
    """Pump one child's output into ours, tagged with which child it came from."""
    for raw in iter(proc.stdout.readline, ""):
        line = raw.rstrip()
        if line:
            print(f"{colour}{label:>8}{RESET} {line}", flush=True)
    proc.stdout.close()


def spawn(cmd, cwd, label, colour, env=None):
    proc = subprocess.Popen(
        cmd, cwd=str(cwd), env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
        text=True, encoding="utf-8", errors="replace", bufsize=1,
        # a group of its own, so Ctrl+C here does not race the child's own handler
        creationflags=subprocess.CREATE_NEW_PROCESS_GROUP if WINDOWS else 0,
    )
    threading.Thread(target=stream, args=(proc, label, colour), daemon=True).start()
    return proc


def stop(proc):
    """Stop a child and everything it started.

    npm spawns vite as a grandchild; terminating npm alone leaves node holding
    the port, and the next run then fails with "address already in use".
    """
    if proc.poll() is not None:
        return
    if WINDOWS:
        subprocess.run(["taskkill", "/PID", str(proc.pid), "/T", "/F"],
                       capture_output=True)
    else:
        proc.terminate()
    try:
        proc.wait(timeout=10)
    except subprocess.TimeoutExpired:
        proc.kill()


def main():
    ap = argparse.ArgumentParser(description="Run the API and the web page together.")
    ap.add_argument("--api-only", action="store_true", help="skip the web page")
    ap.add_argument("--stop", action="store_true",
                    help="stop whatever is running on the app's ports and exit")
    ap.add_argument("--demo", action="store_true",
                    help="serve invented data instead of real documents, for screenshots")
    args = ap.parse_args()

    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass

    # `py run.py --stop` — free every port the app uses, including the ones a
    # stray dev server drifts onto when its usual one is taken.
    if args.stop:
        killed = 0
        for port in [API_PORT] + list(range(WEB_PORT, WEB_PORT + 8)):
            for pid in pids_on(port):
                kill_pid(pid)
                print(f"  stopped pid {pid} on port {port}")
                killed += 1
        print(f"{GREEN}Stopped {killed} process(es).{RESET}" if killed
              else f"{DIM}Nothing was running.{RESET}")
        return 0

    want = [("API", API_PORT)] + ([] if args.api_only else [("web page", WEB_PORT)])
    for label, port in want:
        if port_busy(port):
            pids = ", ".join(str(p) for p in pids_on(port)) or "unknown"
            print(f"{RED}Port {port} is already in use ({label}), by pid {pids}.{RESET}")
            print(f"{DIM}That is usually a server left over from a previous run — it "
                  f"keeps serving old code on this port while a new one moves to "
                  f"another, which looks like the app failing at random.{RESET}")
            print(f"{DIM}Clear it with:{RESET}  py run.py --stop")
            return 1

    if not args.api_only:
        if not FRONTEND.is_dir():
            print(f"{RED}No frontend/ folder at {FRONTEND}{RESET}")
            return 1
        if not (FRONTEND / "node_modules").is_dir():
            print(f"{RED}The web page's dependencies are not installed.{RESET}")
            print(f"{DIM}Run this once:{RESET}")
            print(f"  cd {FRONTEND}")
            print("  npm install --legacy-peer-deps")
            return 1

    procs = []
    try:
        print(f"{DIM}starting the API…{RESET}")
        env = dict(os.environ, GE_DEMO_MODE="1") if args.demo else None
        procs.append(spawn([sys.executable, "-m", "pipeline.api.app"],
                           ROOT, "api", CYAN, env=env))
        if not wait_for(API_PORT):
            print(f"{RED}The API did not come up. See the api lines above.{RESET}")
            return 1

        if not args.api_only:
            npm = shutil.which("npm")
            if not npm:
                print(f"{RED}npm is not on PATH — is Node.js installed?{RESET}")
                return 1
            print(f"{DIM}starting the web page…{RESET}")
            procs.append(spawn([npm, "run", "dev"], FRONTEND, "web", MAGENTA))
            if not wait_for(WEB_PORT):
                print(f"{RED}The web page did not come up. See the web lines above.{RESET}")
                return 1

        url = (f"http://127.0.0.1:{API_PORT}" if args.api_only
               else f"http://localhost:{WEB_PORT}")
        print()
        print(f"  {GREEN}Ready{RESET}  ->  {GREEN}{url}{RESET}")
        if args.demo:
            print(f"  {MAGENTA}DEMO DATA{RESET} {DIM}— uploads are ignored; the screen "
                  f"shows an invented order.{RESET}")
        print(f"  {DIM}Ctrl+C to stop both.{RESET}")
        print()

        # if either side dies, take the other down rather than leave a half-app
        while True:
            for proc in procs:
                if proc.poll() is not None:
                    print(f"\n{RED}One side exited (code {proc.returncode}) — "
                          f"stopping the other.{RESET}")
                    return proc.returncode or 1
            time.sleep(0.5)

    except KeyboardInterrupt:
        print(f"\n{DIM}stopping…{RESET}")
        return 0
    finally:
        for proc in reversed(procs):
            stop(proc)


if __name__ == "__main__":
    raise SystemExit(main())
