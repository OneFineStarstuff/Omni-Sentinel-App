#!/usr/bin/env python3
"""Regression guard: the EU AI Act / DORA release policy must stay Rego v1 clean.

Why this exists
---------------
policy/eu_dora_ai_act.rego was written in Rego v0 (`deny[msg] { ... }`). Under
OPA 1.x that is a *parse* error: `opa eval` exits 2 before evaluating anything.
The CI step therefore reported a red "Enforce EU AI Act & DORA Release Policy"
while no policy had actually run, and a syntax error was indistinguishable from
a compliance breach. This test fails fast, without needing the opa binary, so the
gate can never quietly return to "unevaluated but red".

Run: python3 -m pytest tests/test_eu_dora_policy_syntax.py -q
"""

from __future__ import annotations

import re
import shutil
import subprocess
from pathlib import Path

POLICY = Path(__file__).resolve().parents[1] / "policy" / "eu_dora_ai_act.rego"

# Rego v0 partial-set rule heads: `deny[msg] {` or `deny[msg]{`. Under OPA 1.x
# these are parse errors; the v1 form is `deny contains msg if {`.
V0_RULE_HEAD = re.compile(r"^\s*[A-Za-z_][A-Za-z0-9_]*\s*\[[^\]]*\]\s*\{", re.MULTILINE)


def test_policy_file_exists() -> None:
    assert POLICY.is_file(), f"missing release policy: {POLICY}"


def test_no_rego_v0_rule_heads() -> None:
    source = POLICY.read_text(encoding="utf-8")
    offenders = [m.group(0).strip() for m in V0_RULE_HEAD.finditer(source)]
    assert not offenders, (
        "Rego v0 rule head(s) found; OPA 1.x will fail to parse the policy and the "
        f"release gate will be unevaluated: {offenders}"
    )


def test_deny_uses_v1_partial_set_form() -> None:
    source = POLICY.read_text(encoding="utf-8")
    assert "deny contains msg if {" in source, (
        "policy must define the deny set with the Rego v1 form "
        "'deny contains msg if { ... }'"
    )


def test_policy_parses_and_discriminates_when_opa_available() -> None:
    opa = shutil.which("opa")
    if opa is None:
        return  # binary-free environments still get the syntax guards above

    passing = '{"observed":{"s_sys":0.1,"g_sri":0.1,"delta_drift":0.01,"rtee_coherence":99.9,"worm_max_delay_min":5},"thresholds":{"max_s_sys":0.35,"max_g_sri":0.45,"max_delta_drift":0.045,"min_rtee_coherence":99.5,"max_worm_delay_min":30},"eu_ai_act_annex_iv_ready":true,"eu_ai_act_art17_qms_active":true,"dora_ict_controls_present":true,"missing_artifacts":[]}'
    breaching = '{"observed":{"s_sys":0.9,"g_sri":0.9,"delta_drift":0.5,"rtee_coherence":10.0,"worm_max_delay_min":999},"thresholds":{"max_s_sys":0.35,"max_g_sri":0.45,"max_delta_drift":0.045,"min_rtee_coherence":99.5,"max_worm_delay_min":30},"eu_ai_act_annex_iv_ready":false,"eu_ai_act_art17_qms_active":false,"dora_ict_controls_present":false,"missing_artifacts":["annex-iv"]}'
    query = "data.sentinel.eu_trust.deny[msg]"

    def deny_count(payload: str) -> int:
        proc = subprocess.run(
            [opa, "eval", "--format=json", "-d", str(POLICY), "-i", "/dev/stdin", query],
            input=payload,
            text=True,
            capture_output=True,
            check=False,
        )
        assert proc.returncode == 0, f"opa could not evaluate the policy: {proc.stderr}"
        return len(__import__("json").loads(proc.stdout).get("result", []))

    assert deny_count(passing) == 0, "clean input must produce no deny messages"
    assert deny_count(breaching) >= 6, "breaching input must trip every ceiling"


if __name__ == "__main__":  # allow CI to run this without pytest installed
    import sys

    failures = 0
    for name, fn in sorted(globals().items()):
        if name.startswith("test_") and callable(fn):
            try:
                fn()
            except AssertionError as exc:
                failures += 1
                print(f"FAIL {name}: {exc}")
            else:
                print(f"ok   {name}")
    sys.exit(1 if failures else 0)
