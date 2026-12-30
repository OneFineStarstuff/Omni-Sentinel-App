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

import omni_sentinel_alert_module
import omni_worm_tee_verifier
import pqc_worm_gap_validator
import pqc_worm_logger
import sentinel_endpoint_gsri_monitor
import tee_tpm_attestation_monitor
import verify_pqc_worm_and_tee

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


def get_gsri_monitor_payload() -> Dict[str, Any]:
    report = _load_json(sentinel_endpoint_gsri_monitor.REPORT_PATH, default=None)
    if not isinstance(report, dict):
        report = sentinel_endpoint_gsri_monitor.monitor_once(
            endpoints=sentinel_endpoint_gsri_monitor.DEFAULT_ENDPOINTS,
            live_http=False,
            dispatch_alerts=False,
        )
    incidents = omni_sentinel_alert_module.list_incidents(limit=15)
    deliveries = omni_sentinel_alert_module.get_recent_webhook_deliveries(limit=15)
    return {
        "apiVersion": "1.0.0",
        "generatedAtUtc": datetime.now(timezone.utc).isoformat(),
        "report": report,
        "incidents": incidents,
        "webhookDeliveries": deliveries,
    }


def get_schedule_verification_payload() -> Dict[str, Any]:
    report = _load_json(verify_pqc_worm_and_tee.REPORT_JSON_FILE, default=None)
    if not isinstance(report, dict):
        report = verify_pqc_worm_and_tee.run_unified_verification(write_outputs=True)
    return {
        "apiVersion": "1.0.0",
        "generatedAtUtc": datetime.now(timezone.utc).isoformat(),
        "verification": report,
    }


def action_evaluate_gsri_monitor(
    gsri_override: Optional[Any] = None,
    dispatch_alerts: bool = True,
) -> Dict[str, Any]:
    parsed_override: Optional[float] = None
    if gsri_override is not None and gsri_override != "":
        try:
            val = float(gsri_override)
            if not (0.0 <= val <= 1.0):
                raise ValueError("gsriOverride must be between 0.0 and 1.0")
            parsed_override = val
        except (TypeError, ValueError) as exc:
            raise ValueError(f"Invalid gsriOverride: {exc}") from exc

    report = sentinel_endpoint_gsri_monitor.monitor_once(
        endpoints=sentinel_endpoint_gsri_monitor.DEFAULT_ENDPOINTS,
        live_http=True,
        gsri_override=parsed_override,
        dispatch_alerts=bool(dispatch_alerts),
    )
    return {
        "ok": True,
        "action": "evaluate_gsri_monitor",
        "executedAtUtc": datetime.now(timezone.utc).isoformat(),
        "report": report,
        "incidents": omni_sentinel_alert_module.list_incidents(limit=15),
        "webhookDeliveries": omni_sentinel_alert_module.get_recent_webhook_deliveries(limit=15),
    }


def action_verify_worm_tee(
    max_gap_minutes: int = 65,
    alert_on_failure: bool = True,
) -> Dict[str, Any]:
    try:
        gap_int = int(max_gap_minutes)
        if gap_int < 1 or gap_int > 1440:
            gap_int = 65
    except (TypeError, ValueError):
        gap_int = 65
    verification = verify_pqc_worm_and_tee.run_unified_verification(
        max_gap_minutes=gap_int,
        write_outputs=True,
        alert_on_failure=bool(alert_on_failure),
    )
    return {
        "ok": True,
        "action": "verify_worm_tee",
        "executedAtUtc": datetime.now(timezone.utc).isoformat(),
        "verification": verification,
    }


def action_webhook_test_delivery(
    event_type: str = "G_SRI_THRESHOLD_EXCEEDED",
    webhook_url: Optional[str] = None,
    custom_payload: Optional[Dict[str, Any]] = None,
    destination_kind: str = "GENERIC",
) -> Dict[str, Any]:
    cleaned_url = (webhook_url or "").strip() or None
    return omni_sentinel_alert_module.send_admin_test_webhook(
        event_type=event_type,
        webhook_url=cleaned_url,
        custom_payload=custom_payload,
        destination_kind=destination_kind,
    )


def action_webhook_batch_test(
    destinations: List[Dict[str, Any]],
    event_type: str = "G_SRI_THRESHOLD_EXCEEDED",
    custom_payload: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    return omni_sentinel_alert_module.send_admin_batch_test_webhooks(
        destinations=destinations,
        event_type=event_type,
        custom_payload=custom_payload,
    )


def action_webhook_verify_hmac(
    raw_payload: str = "",
    signature: str = "",
) -> Dict[str, Any]:
    return omni_sentinel_alert_module.verify_webhook_hmac_signature(
        raw_payload=raw_payload,
        provided_signature=signature,
    )


def action_webhook_test_replay(
    event_id: str = "",
    nonce: str = "",
    event_timestamp_utc: str = "",
    max_skew_seconds: int = 300,
) -> Dict[str, Any]:
    try:
        skew = int(max_skew_seconds)
    except (TypeError, ValueError):
        skew = 300
    return omni_sentinel_alert_module.verify_and_record_replay_nonce(
        event_id=event_id,
        nonce=nonce,
        event_timestamp_utc=event_timestamp_utc,
        max_skew_seconds=skew,
    )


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
    if action == "gsri-monitor":
        return get_gsri_monitor_payload()
    if action == "schedule-verification":
        return get_schedule_verification_payload()
    if action == "evaluate-gsri-monitor":
        return action_evaluate_gsri_monitor(
            gsri_override=body.get("gsriOverride"),
            dispatch_alerts=bool(body.get("dispatchAlerts", True)),
        )
    if action == "verify-worm-tee":
        return action_verify_worm_tee(
            max_gap_minutes=int(body.get("maxGapMinutes", 65)),
            alert_on_failure=bool(body.get("alertOnFailure", True)),
        )
    if action == "webhook-test-delivery":
        return action_webhook_test_delivery(
            event_type=str(body.get("eventType", "G_SRI_THRESHOLD_EXCEEDED")),
            webhook_url=body.get("webhookUrl"),
            custom_payload=body.get("customPayload"),
            destination_kind=str(body.get("destinationKind", "GENERIC")),
        )
    if action == "webhook-batch-test":
        return action_webhook_batch_test(
            destinations=body.get("destinations") or [],
            event_type=str(body.get("eventType", "G_SRI_THRESHOLD_EXCEEDED")),
            custom_payload=body.get("customPayload"),
        )
    if action == "webhook-verify-hmac":
        return action_webhook_verify_hmac(
            raw_payload=str(body.get("rawPayload", "")),
            signature=str(body.get("signature", "")),
        )
    if action == "webhook-test-replay":
        return action_webhook_test_replay(
            event_id=str(body.get("eventId", "")),
            nonce=str(body.get("nonce", "")),
            event_timestamp_utc=str(body.get("eventTimestampUtc", "")),
            max_skew_seconds=body.get("maxSkewSeconds", 300),
        )
    raise ValueError(f"Unsupported action: {action}")


DEFAULT_ALLOWED_ORIGINS = {
    "http://127.0.0.1:5173",
    "http://localhost:5173",
    "http://127.0.0.1:4173",
    "http://localhost:4173",
}


def _resolve_cors_origin(origin_header: Optional[str]) -> Optional[str]:
    if not origin_header:
        return None
    env_raw = os.getenv("OMNI_ALLOWED_ORIGINS", "")
    extra = {o.strip().rstrip("/") for o in env_raw.split(",") if o.strip()}
    allowed = DEFAULT_ALLOWED_ORIGINS | extra
    normalized = origin_header.strip().rstrip("/")
    if normalized in allowed:
        return normalized
    return None


class VardataApiHandler(BaseHTTPRequestHandler):
    def _send_json(self, status_code: int, payload: Any) -> None:
        raw = json.dumps(payload).encode("utf-8")
        self.send_response(status_code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        allowed_origin = _resolve_cors_origin(self.headers.get("Origin"))
        if allowed_origin:
            self.send_header("Access-Control-Allow-Origin", allowed_origin)
            self.send_header("Vary", "Origin")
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
            elif path == "/api/vardata/gsri-monitor":
                self._send_json(200, get_gsri_monitor_payload())
            elif path == "/api/vardata/schedule-verification":
                self._send_json(200, get_schedule_verification_payload())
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
            elif path == "/api/vardata/monitor/evaluate":
                self._send_json(
                    200,
                    action_evaluate_gsri_monitor(
                        gsri_override=body.get("gsriOverride"),
                        dispatch_alerts=bool(body.get("dispatchAlerts", True)),
                    ),
                )
            elif path == "/api/vardata/monitor/verify-worm-tee":
                self._send_json(
                    200,
                    action_verify_worm_tee(
                        max_gap_minutes=body.get("maxGapMinutes", 65),
                        alert_on_failure=bool(body.get("alertOnFailure", True)),
                    ),
                )
            elif path == "/api/vardata/webhook/test-delivery":
                self._send_json(
                    200,
                    action_webhook_test_delivery(
                        event_type=str(body.get("eventType", "G_SRI_THRESHOLD_EXCEEDED")),
                        webhook_url=body.get("webhookUrl"),
                        custom_payload=body.get("customPayload"),
                        destination_kind=str(body.get("destinationKind", "GENERIC")),
                    ),
                )
            elif path == "/api/vardata/webhook/batch-test":
                self._send_json(
                    200,
                    action_webhook_batch_test(
                        destinations=body.get("destinations") or [],
                        event_type=str(body.get("eventType", "G_SRI_THRESHOLD_EXCEEDED")),
                        custom_payload=body.get("customPayload"),
                    ),
                )
            elif path == "/api/vardata/webhook/verify-hmac":
                self._send_json(
                    200,
                    action_webhook_verify_hmac(
                        raw_payload=str(body.get("rawPayload", "")),
                        signature=str(body.get("signature", "")),
                    ),
                )
            elif path == "/api/vardata/webhook/test-replay":
                self._send_json(
                    200,
                    action_webhook_test_replay(
                        event_id=str(body.get("eventId", "")),
                        nonce=str(body.get("nonce", "")),
                        event_timestamp_utc=str(body.get("eventTimestampUtc", "")),
                        max_skew_seconds=body.get("maxSkewSeconds", 300),
                    ),
                )
            else:
                self._send_json(404, {"error": f"Unknown POST endpoint: {path}"})
        except ValueError as exc:
            self._send_json(400, {"error": str(exc)})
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
            "gsri-monitor",
            "schedule-verification",
            "evaluate-gsri-monitor",
            "verify-worm-tee",
            "webhook-test-delivery",
            "webhook-batch-test",
            "webhook-verify-hmac",
            "webhook-test-replay",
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
