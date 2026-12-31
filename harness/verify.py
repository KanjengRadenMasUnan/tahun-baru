#!/usr/bin/env python3
"""Run the project's checks. Exit 0 = passed, 1 = failed, 2 = nothing was checked."""
import json, os, shutil, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TIMEOUT, TAIL = 900, 80
results = []

def run(cmd, shell=False, skip_codes=()):
    label = cmd if shell else " ".join(cmd)
    if not shell:
        exe = shutil.which(cmd[0])
        if not exe:
            print(f"SKIP  {label} (tool not found)")
            return
        cmd = [exe] + cmd[1:]
    try:
        p = subprocess.run(cmd, cwd=ROOT, shell=shell, stdin=subprocess.DEVNULL,
                           stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True,
                           errors="replace", timeout=TIMEOUT, env={**os.environ, "CI": "true"})
    except subprocess.TimeoutExpired:
        print(f"FAIL  {label} (timeout {TIMEOUT}s)")
        results.append(False)
        return
    if p.returncode in skip_codes:
        print(f"SKIP  {label} (nothing to check)")
        return
    ok = p.returncode == 0
    results.append(ok)
    print(f"{'PASS' if ok else 'FAIL'}  {label}")
    if not ok:
        print("\n".join(p.stdout.splitlines()[-TAIL:]))

def has(name):
    return (ROOT / name).exists()

def node():
    pkg = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
    pm = ("pnpm" if has("pnpm-lock.yaml") else "yarn" if has("yarn.lock")
          else "bun" if has("bun.lock") or has("bun.lockb") else "npm")
    scripts = pkg.get("scripts", {})
    for name in ("lint", "typecheck", "type-check", "test", "build"):
        if name in scripts and "no test specified" not in scripts[name]:
            run([pm, "run", name])

def python():
    local = [ROOT / ".venv/bin/python", ROOT / ".venv/Scripts/python.exe"]
    py = next((str(p) for p in local if p.exists()), sys.executable)
    def installed(mod):
        return subprocess.run([py, "-c", f"import {mod}"], capture_output=True).returncode == 0
    if installed("ruff"):
        run([py, "-m", "ruff", "check", "."])
    cfg = (ROOT / "pyproject.toml").read_text(encoding="utf-8") if has("pyproject.toml") else ""
    if installed("mypy") and ("[tool.mypy]" in cfg or has("mypy.ini")):
        run([py, "-m", "mypy", "."])
    if installed("pytest"):
        run([py, "-m", "pytest", "-q"], skip_codes=(5,))

def main():
    override = ROOT / "harness/verify.json"
    if override.exists():
        for cmd in json.loads(override.read_text(encoding="utf-8"))["commands"]:
            run(cmd, shell=True)
    else:
        if has("package.json"): node()
        if any(map(has, ("pyproject.toml", "requirements.txt", "setup.py"))): python()
        if has("go.mod"): run(["go", "vet", "./..."]); run(["go", "test", "./..."])
        if has("Cargo.toml"): run(["cargo", "check"]); run(["cargo", "test"])
        if has("pom.xml"): run(["mvn", "-q", "-B", "test"])
        if has("gradlew"):
            run([str(ROOT / ("gradlew.bat" if os.name == "nt" else "gradlew")), "test"])
        if any(ROOT.glob("*.sln")) or any(ROOT.glob("*.csproj")): run(["dotnet", "test"])
        if has("composer.json"):
            data = json.loads((ROOT / "composer.json").read_text(encoding="utf-8"))
            if "test" in data.get("scripts", {}): run(["composer", "test"])
        if has("pubspec.yaml"):
            tool = "flutter" if "sdk: flutter" in (ROOT / "pubspec.yaml").read_text(encoding="utf-8") else "dart"
            run([tool, "analyze"]); run([tool, "test"])
    if not results:
        print("RESULT: NOTHING CHECKED (add harness/verify.json)")
        return 2
    print(f"RESULT: {sum(results)}/{len(results)} passed")
    return 0 if all(results) else 1

if __name__ == "__main__":
    sys.exit(main())
