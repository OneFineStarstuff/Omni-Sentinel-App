#!/usr/bin/env python3
"""
sentinel_vardata_api.py — Live Vardata Validation & Guided Remediation Backend API
Omni-Sentinel Cognitive Execution Environment

Serves live PQC WORM gap validation, TEE/TPM PCR_MATCH attestation status, alerts,
and executes real catch-up / restore remediation actions against `vardata/`.
Can run both as a standalone HTTP server (`python3 sentinel_vardata_api.py --port 8787`)
and as a single-shot CLI responder (`--action overview`) for Vite middleware integration.
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any, Dict, List, Optional
from urllib.parse import urlparse

APP_ROOT = os.path.dirname(os.path.abspath(__file__))
if APP_ROOT not in sys.path:
    sys.path.insert(0, APP_ROOT)

import omni_worm_tee_verifier
import pqc_worm_gap_validator
import pqc_worm_logger
import tee_tpm_attestation_monitor

VAR_DIR = os.path.join(APP_ROOT, "vardata")
ALERTS_FILE = os.path.join(VAR_DIR, "alerts.json")
BATCHES_FILE = os.path.join(VAR_DIR, "pqc_worm_batches.json")
TEE_STATUS_FILE = os.path.join(VAR_DIR, "tee_tpm_attestation_status.json")
TEE_HEALTH_FILE = os.path.join(VAR_DIR, "tee_tpm_attestation_health_report.json")
TELEMETRY_SNAPSHOT_FILE = os.path.join(VAR_DIR, "telemetry_snapshot.json")


def _load_json(path: str, default: Any) -> Any:
    if os.path.exists(path):
        try:
            with open(path, "r", encoding="utf-8") as fh:
                return json.load(fh)
        except Exception:
            return default
    return default


def _save_json(path: str, data: Any) -> None:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as fh:
        json.dump(data, fh, indent=2)


def get_worm_validation_payload(refresh: bool = True) -> Dict[str, Any]:
    if refresh:
        report = pqc_worm_gap_validator.validate_pqc_worm_batches_and_schedule(
            write_report=True
        )
    else:
        report = _load_json(
            pqc_worm_gap_validator.VALIDATION_REPORT_JSON,
            default=None,
        ) or pqc_worm_gap_validator.validate_pqc_worm_batches_and_schedule(
            write_report=True
        )
    batches = _load_json(BATCHES_FILE, default=[])
    if not isinstance(batches, list):
        batches = []
    return {
        "report": report,
        "batches": list(reversed(batches))[:25],
        "totalBatchesCount": len(batches),
    }


def get_tee_status_payload(refresh: bool = False) -> Dict[str, Any]:
    if refresh or not os.path.exists(TEE_HEALTH_FILE):
        health_report = tee_tpm_attestation_monitor.query_and_verify_attestations()
    else:
        health_report = _load_json(TEE_HEALTH_FILE, default={})
    nodes = _load_json(TEE_STATUS_FILE, default=[])
    if not isinstance(nodes, list):
        nodes = []
    return {
        "healthReport": health_report,
        "nodes": nodes,
    }


def get_overview_payload(refresh_validator: bool = True) -> Dict[str, Any]:
    worm = get_worm_validation_payload(refresh=refresh_validator)
    tee = get_tee_status_payload(refresh=False)
    alerts = _load_json(ALERTS_FILE, default=[])
    if not isinstance(alerts, list):
        alerts = []
    snapshot = _load_json(TELEMETRY_SNAPSHOT_FILE, default={})
    compliance_health = _load_json(
        omni_worm_tee_verifier.COMPLIANCE_HEALTH_JSON,
        default={},
    )
    return {
        "apiVersion": "1.0.0",
        "source": "live_vardata_backend",
        "generatedAtUtc": datetime.now(timezone.utc).isoformat(),
        "worm": worm,
        "tee": tee,
        "alerts": alerts[:20],
        "telemetrySnapshot": snapshot,
        "complianceHealth": compliance_health,
    }


def action_worm_commit() -> Dict[str, Any]:
    success, commit_record = pqc_worm_logger.commit_worm_batch()
    validation_report = pqc_worm_gap_validator.validate_pqc_worm_batches_and_schedule(
        write_report=True
    )
    compliance_report = omni_worm_tee_verifier.generate_compliance_health_report(
        max_delay_minutes=30
    )
    return {
        "ok": bool(success),
        "action": "worm_commit",
        "executedAtUtc": datetime.now(timezone.utc).isoformat(),
        "commitRecord": commit_record,
        "complianceStatus": compliance_report.get("overall_status"),
        "overview": get_overview_payload(refresh_validator=False),
        "validationReport": validation_report,
    }


def action_run_validator() -> Dict[str, Any]:
    validation_report = pqc_worm_gap_validator.validate_pqc_worm_batches_and_schedule(
        write_report=True
    )
    compliance_report = omni_worm_tee_verifier.generate_compliance_health_report(
        max_delay_minutes=30
    )
    tee_health = tee_tpm_attestation_monitor.query_and_verify_attestations()
    return {
        "ok": True,
        "action": "run_validator",
        "executedAtUtc": datetime.now(timezone.utc).isoformat(),
        "complianceStatus": compliance_report.get("overall_status"),
        "teeStatus": tee_health.get("overall_status"),
        "validationReport": validation_report,
        "overview": get_overview_payload(refresh_validator=False),
    }


def action_tee_restore() -> Dict[str, Any]:
    tee_tpm_attestation_monitor.restore_nominal_attestations()
    health_report = tee_tpm_attestation_monitor.query_and_verify_attestations()
    omni_worm_tee_verifier.generate_compliance_health_report(max_delay_minutes=30)
    return {
        "ok": health_report.get("overall_status") == "HEALTHY",
        "action": "tee_restore",
        "executedAtUtc": datetime.now(timezone.utc).isoformat(),
        "teeHealth": health_report,
        "overview": get_overview_payload(refresh_validator=False),
    }


def action_tee_simulate_mismatch(node_id: Optional[str] = None) -> Dict[str, Any]:
    target = (node_id or "TEE-INTEL-02").strip() or "TEE-INTEL-02"
    health_report = tee_tpm_attestation_monitor.query_and_verify_attestations(
        simulate_mismatch_node=target
    )
    return {
        "ok": True,
        "action": "tee_simulate_mismatch",
        "targetNode": target,
        "executedAtUtc": datetime.now(timezone.utc).isoformat(),
        "teeHealth": health_report,
        "overview": get_overview_payload(refresh_validator=False),
    }


def action_ack_alert(alert_id: Optional[str]) -> Dict[str, Any]:
    alerts = _load_json(ALERTS_FILE, default=[])
    if not isinstance(alerts, list):
        alerts = []
    updated = False
    for item in alerts:
        if alert_id and item.get("alert_id") == alert_id:
            item["acknowledged"] = True
            item["acknowledged_at_utc"] = datetime.now(timezone.utc).isoformat()
            updated = True
    if updated:
        _save_json(ALERTS_FILE, alerts)
    return {
        "ok": True,
        "action": "ack_alert",
        "alertId": alert_id,
        "updated": updated,
        "alerts": alerts[:20],
    }


def dispatch_cli_action(action: str, payload: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    body = payload or {}
    if action == "overview":
        return get_overview_payload(refresh_validator=True)
    if action == "worm-validation":
        return get_worm_validation_payload(refresh=True)
    if action == "tee-status":
        return get_tee_status_payload(refresh=True)
    if action == "worm-commit":
        return action_worm_commit()
    if action == "run-validator":
        return action_run_validator()
    if action == "tee-restore":
        return action_tee_restore()
    if action == "tee-simulate-mismatch":
        return action_tee_simulate_mismatch(body.get("nodeId"))
    if action == "ack-alert":
        return action_ack_alert(body.get("alertId"))
    raise ValueError(f"Unsupported action: {action}")


class VardataApiHandler(BaseHTTPRequestHandler):
    def _send_json(self, status_code: int, payload: Any) -> None:
        raw = json.dumps(payload).encode("utf-8")
        self.send_response(status_code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()
        self.wfile.write(raw)

    def _read_json_body(self) -> Dict[str, Any]:
        length = int(self.headers.get("Content-Length") or 0)
        if length <= 0:
            return {}
        raw = self.rfile.read(length).decode("utf-8", errors="replace")
        try:
            parsed = json.loads(raw)
            return parsed if isinstance(parsed, dict) else {}
        except Exception:
            return {}

    def do_OPTIONS(self) -> None:
        self._send_json(204, {})

    def do_GET(self) -> None:
        path = urlparse(self.path).path.rstrip("/")
        try:
            if path in ("/api/vardata/health", "/health"):
                self._send_json(
                    200,
                    {"status": "ok", "service": "sentinel_vardata_api", "utc": datetime.now(timezone.utc).isoformat()},
                )
            elif path == "/api/vardata/overview":
                self._send_json(200, get_overview_payload(refresh_validator=True))
            elif path == "/api/vardata/worm-validation":
                self._send_json(200, get_worm_validation_payload(refresh=True))
            elif path == "/api/vardata/tee-status":
                self._send_json(200, get_tee_status_payload(refresh=False))
            else:
                self._send_json(404, {"error": f"Unknown GET endpoint: {path}"})
        except Exception as exc:
            self._send_json(500, {"error": str(exc)})

    def do_POST(self) -> None:
        path = urlparse(self.path).path.rstrip("/")
        body = self._read_json_body()
        try:
            if path == "/api/vardata/remediate/worm-commit":
                self._send_json(200, action_worm_commit())
            elif path == "/api/vardata/remediate/run-validator":
                self._send_json(200, action_run_validator())
            elif path == "/api/vardata/remediate/tee-restore":
                self._send_json(200, action_tee_restore())
            elif path == "/api/vardata/remediate/tee-simulate-mismatch":
                self._send_json(200, action_tee_simulate_mismatch(body.get("nodeId")))
            elif path == "/api/vardata/alerts/ack":
                self._send_json(200, action_ack_alert(body.get("alertId")))
            else:
                self._send_json(404, {"error": f"Unknown POST endpoint: {path}"})
        except Exception as exc:
            self._send_json(500, {"error": str(exc)})

    def log_message(self, format: str, *args: Any) -> None:
        # Quiet standard stderr HTTP logs unless troubleshooting
        return


def main() -> int:
    parser = argparse.ArgumentParser(description="Live Vardata Validation & Remediation Backend API")
    parser.add_argument("--host", default="127.0.0.1", help="Bind host (default 127.0.0.1)")
    parser.add_argument("--port", type=int, default=8787, help="Bind port (default 8787)")
    parser.add_argument(
        "--action",
        choices=[
            "overview",
            "worm-validation",
            "tee-status",
            "worm-commit",
            "run-validator",
            "tee-restore",
            "tee-simulate-mismatch",
            "ack-alert",
        ],
        help="Execute single backend API action and print JSON to stdout",
    )
    parser.add_argument("--payload-json", default="{}", help="JSON payload for --action")
    args = parser.parse_args()

    if args.action:
        import contextlib

        try:
            payload = json.loads(args.payload_json or "{}")
        except Exception:
            payload = {}
        with contextlib.redirect_stdout(sys.stderr):
            result = dispatch_cli_action(args.action, payload)
        sys.stdout.write(json.dumps(result) + "\n")
        sys.stdout.flush()
        return 0

    server = ThreadingHTTPServer((args.host, args.port), VardataApiHandler)
    print(f"[sentinel_vardata_api] Serving live vardata validation API on http://{args.host}:{args.port}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        server.server_close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
