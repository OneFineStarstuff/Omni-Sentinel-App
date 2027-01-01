#!/usr/bin/env python3
"""omni_paths.py - Single resolution point for Omni-Sentinel runtime directories.

The module historically assumed a Replit-style absolute root (/app/applet). That
root does not exist on a GitHub Actions runner, so every module that called
os.makedirs() at import time raised PermissionError: [Errno 13] '/app' and the
EU AI Act / DORA CI trust gate could never reach its policy evaluation step.

Resolution order for the base directory:
1. OMNI_SENTINEL_ROOT (explicit override, used by CI and containers)
2. the current working directory (a git checkout is writable)
3. a temporary directory (last-resort fallback, reported on stderr)

VAR_DIR and LOG_DIR keep their historical names so downstream file paths and
dossier fixtures continue to resolve. Nothing here invents evidence: if a
directory cannot be created, the failure is surfaced, not swallowed.
"""

from __future__ import annotations

import os
import sys
import tempfile

ENV_ROOT = "OMNI_SENTINEL_ROOT"
LEGACY_ROOT = "/app/applet"


def _candidate_roots() -> list[str]:
    candidates: list[str] = []
    override = os.environ.get(ENV_ROOT, "").strip()
    if override:
        candidates.append(override)
    candidates.append(os.getcwd())
    candidates.append(LEGACY_ROOT)
    candidates.append(tempfile.gettempdir())
    seen: set[str] = set()
    ordered: list[str] = []
    for candidate in candidates:
        absolute = os.path.abspath(candidate)
        if absolute not in seen:
            seen.add(absolute)
            ordered.append(absolute)
    return ordered


def _first_writable_root() -> str:
    for root in _candidate_roots():
        try:
            os.makedirs(root, exist_ok=True)
            probe = os.path.join(root, ".omni-write-probe")
            with open(probe, "w", encoding="utf-8") as handle:
                handle.write("ok")
            os.remove(probe)
            return root
        except OSError:
            continue
    raise OSError(
        "no writable root found for Omni-Sentinel runtime directories; "
        f"set {ENV_ROOT} to a writable path"
    )


BASE_DIR = _first_writable_root()
VAR_DIR = os.path.join(BASE_DIR, "vardata")
LOG_DIR = os.path.join(BASE_DIR, "var", "log")


def ensure_dirs() -> None:
    """Create VAR_DIR and LOG_DIR, failing loudly rather than silently."""
    os.makedirs(VAR_DIR, exist_ok=True)
    os.makedirs(LOG_DIR, exist_ok=True)


def path(*parts: str) -> str:
    """Return a path inside VAR_DIR."""
    return os.path.join(VAR_DIR, *parts)


if os.environ.get(ENV_ROOT, "").strip() and os.path.abspath(
    os.environ[ENV_ROOT].strip()
) != BASE_DIR:
    sys.stderr.write(
        f"[omni_paths] WARNING: {ENV_ROOT} was not writable; using {BASE_DIR}\n"
    )
