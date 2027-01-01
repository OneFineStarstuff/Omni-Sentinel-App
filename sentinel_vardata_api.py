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
import base64
import hashlib
import hmac
import json
import os
import secrets
import struct
import sys
import threading
import time
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import parse_qs, urlparse

APP_ROOT = os.path.dirname(os.path.abspath(__file__))
if APP_ROOT not in sys.path:
    sys.path.insert(0, APP_ROOT)

import omni_sentinel_alert_module
import omni_worm_tee_verifier
import pqc_worm_gap_validator
import pqc_worm_logger
import sentinel_endpoint_gsri_monitor
import tee_tpm_attestation_monitor
import tee_tpm_attestation_validator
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
    if action == "attestation-validation":
        return tee_tpm_attestation_validator.get_latest_validation_report()
    if action == "attestation-validate":
        return tee_tpm_attestation_validator.run_validation_cycle(
            max_quote_latency_ms=float(body.get("maxQuoteLatencyMs", 5.0)),
            simulate_deviation_node=body.get("simulateDeviationNode"),
            persist_report=not bool(body.get("simulateDeviationNode")),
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


ROLE_SCOPES: Dict[str, List[str]] = {
    "REGULATOR": ["monitoring:read", "monitoring:write", "webhook:dispatch", "webhook:inspect", "export:download", "zkp:verify", "remediate:execute"],
    "SECOPS": ["monitoring:read", "monitoring:write", "webhook:dispatch", "webhook:inspect", "export:download", "zkp:verify", "remediate:execute"],
    "CHIEF_RISK_OFFICER": ["monitoring:read", "webhook:inspect", "export:download", "zkp:verify"],
    "AI_SAFETY_ENGINEER": ["monitoring:read", "zkp:verify"],
    "AUDITOR": ["monitoring:read", "webhook:inspect", "export:download", "zkp:verify"],
}

GET_ROUTE_SCOPES: Dict[str, str] = {
    "/api/vardata/overview": "monitoring:read",
    "/api/vardata/worm-validation": "monitoring:read",
    "/api/vardata/tee-status": "monitoring:read",
    "/api/vardata/gsri-monitor": "monitoring:read",
    "/api/vardata/schedule-verification": "monitoring:read",
}

POST_ROUTE_SCOPES: Dict[str, str] = {
    "/api/vardata/remediate/worm-commit": "remediate:execute",
    "/api/vardata/remediate/run-validator": "remediate:execute",
    "/api/vardata/remediate/tee-restore": "remediate:execute",
    "/api/vardata/remediate/tee-simulate-mismatch": "remediate:execute",
    "/api/vardata/alerts/ack": "monitoring:write",
    "/api/vardata/monitor/evaluate": "monitoring:write",
    "/api/vardata/monitor/verify-worm-tee": "monitoring:write",
    "/api/vardata/webhook/test-delivery": "webhook:dispatch",
    "/api/vardata/webhook/batch-test": "webhook:dispatch",
    "/api/vardata/webhook/verify-hmac": "webhook:inspect",
    "/api/vardata/webhook/test-replay": "webhook:inspect",
}


def _load_configured_tokens() -> List[Dict[str, Any]]:
    tokens: List[Dict[str, Any]] = []
    raw_json = os.environ.get("OMNI_SENTINEL_API_TOKENS_JSON", "").strip()
    if raw_json:
        try:
            parsed = json.loads(raw_json)
            if isinstance(parsed, dict):
                for tok, meta in parsed.items():
                    if not isinstance(tok, str) or len(tok.strip()) < 8:
                        continue
                    if isinstance(meta, dict):
                        role = str(meta.get("role", "AUDITOR")).upper()
                        scopes = meta.get("scopes") or ROLE_SCOPES.get(role, ["monitoring:read"])
                        tokens.append({"token": tok.strip(), "role": role, "scopes": [str(s) for s in scopes], "subject": str(meta.get("subject", role.lower()))})
                    elif isinstance(meta, str):
                        role = meta.upper()
                        tokens.append({"token": tok.strip(), "role": role, "scopes": ROLE_SCOPES.get(role, ["monitoring:read"]), "subject": role.lower()})
        except Exception:
            pass
    single = os.environ.get("OMNI_SENTINEL_OPERATOR_TOKEN", "").strip()
    if single:
        tokens.append({"token": single, "role": "SECOPS", "scopes": ROLE_SCOPES["SECOPS"], "subject": "env-operator"})
    return tokens


_WEBAUTHN_LOCK = threading.Lock()
_WEBAUTHN_CHALLENGE_TTL_SEC = 120.0
_WEBAUTHN_MAX_CHALLENGES = 200
_WEBAUTHN_ESCALATION_TTL_SEC = 15 * 60
_WEBAUTHN_SESSION_SECRET = (
    os.environ.get("OMNI_SENTINEL_WEBAUTHN_SESSION_SECRET", "").strip().encode("utf-8")
    or secrets.token_bytes(32)
)
_WEBAUTHN_CHALLENGES: Dict[str, Dict[str, Any]] = {}
_WEBAUTHN_CREDENTIALS: Dict[str, Dict[str, Any]] = {}
_WEBAUTHN_AUDIT_LOG: List[Dict[str, Any]] = []


def _record_webauthn_audit(event: str, credential_id: str, role: str, detail: str) -> None:
    _WEBAUTHN_AUDIT_LOG.insert(0, {
        "id": secrets.token_hex(8),
        "timestampUtc": datetime.now(timezone.utc).isoformat(),
        "event": event,
        "credentialId": credential_id,
        "role": role,
        "detail": detail,
    })
    if len(_WEBAUTHN_AUDIT_LOG) > 150:
        del _WEBAUTHN_AUDIT_LOG[150:]


def _b64url_encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).decode("ascii").rstrip("=")


def _b64url_decode(val: str) -> bytes:
    padded = val.replace("-", "+").replace("_", "/")
    mod = len(padded) % 4
    if mod:
        padded += "=" * (4 - mod)
    return base64.b64decode(padded)


def _issue_webauthn_escalation_token(role: str, credential_id: str, user_verified: bool) -> Tuple[str, str]:
    now_sec = int(time.time())
    exp_sec = now_sec + _WEBAUTHN_ESCALATION_TTL_SEC
    payload = {
        "sub": f"webauthn:{credential_id[:12]}",
        "role": role,
        "scopes": list(ROLE_SCOPES.get(role, ["monitoring:read"])),
        "iat": now_sec,
        "exp": exp_sec,
        "cred_id": credential_id,
        "uv": bool(user_verified),
    }
    payload_b64 = _b64url_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    sig = hmac.new(_WEBAUTHN_SESSION_SECRET, payload_b64.encode("ascii"), hashlib.sha256).digest()
    token = f"we.{payload_b64}.{_b64url_encode(sig)}"
    return token, datetime.fromtimestamp(exp_sec, tz=timezone.utc).isoformat()


def _verify_webauthn_escalation_token(token: str) -> Tuple[bool, Dict[str, Any]]:
    if not token.startswith("we."):
        return False, {"reason": "Not a WebAuthn escalation token."}
    parts = token.split(".")
    if len(parts) != 3 or not parts[1] or not parts[2]:
        return False, {"reason": "Malformed WebAuthn escalation token."}
    expected_sig = _b64url_encode(
        hmac.new(_WEBAUTHN_SESSION_SECRET, parts[1].encode("ascii"), hashlib.sha256).digest()
    )
    if not hmac.compare_digest(expected_sig, parts[2]):
        return False, {"reason": "Invalid escalation token signature."}
    try:
        payload = json.loads(_b64url_decode(parts[1]).decode("utf-8"))
        role = str(payload.get("role", "")).upper()
        exp = int(payload.get("exp", 0))
        if role not in ROLE_SCOPES:
            return False, {"reason": "Unknown role in escalation token."}
        if exp <= int(time.time()):
            return False, {"reason": "WebAuthn escalation token has expired."}
        cred_id = str(payload.get("cred_id") or "")
        if cred_id:
            with _WEBAUTHN_LOCK:
                reg = _WEBAUTHN_CREDENTIALS.get(cred_id)
                if reg and reg.get("revoked"):
                    return False, {"reason": "WebAuthn security key has been revoked."}
        scopes = [str(s) for s in (payload.get("scopes") or ROLE_SCOPES[role])]
        return True, {
            "role": role,
            "subject": str(payload.get("sub") or f"webauthn:{role.lower()}"),
            "scopes": scopes,
        }
    except Exception:
        return False, {"reason": "Unreadable escalation token payload."}


def _resolve_rp_id(headers: Any) -> str:
    configured = os.environ.get("OMNI_WEBAUTHN_RP_ID", "").strip()
    if configured:
        return configured
    raw_host = str(headers.get("Host") or "localhost").strip()
    parsed = urlparse(f"http://{raw_host}")
    return parsed.hostname or "localhost"


def _prune_webauthn_challenges(now: float) -> None:
    expired = [cid for cid, rec in _WEBAUTHN_CHALLENGES.items() if rec["expires_at"] <= now]
    for cid in expired:
        _WEBAUTHN_CHALLENGES.pop(cid, None)
    while len(_WEBAUTHN_CHALLENGES) >= _WEBAUTHN_MAX_CHALLENGES:
        oldest_key = next(iter(_WEBAUTHN_CHALLENGES))
        _WEBAUTHN_CHALLENGES.pop(oldest_key, None)


def _handle_webauthn_challenge(headers: Any, body: Dict[str, Any]) -> Tuple[int, Dict[str, Any]]:
    action = str(body.get("action") or "").strip().lower()
    target_role = str(body.get("targetRole") or "").strip().upper()
    if action not in ("create", "get"):
        return 400, {"message": "Invalid WebAuthn action; expected 'create' or 'get'."}
    if target_role not in ROLE_SCOPES:
        return 400, {"message": f"Invalid targetRole '{target_role}'."}
    now = time.time()
    challenge_id = secrets.token_urlsafe(18)
    challenge = _b64url_encode(secrets.token_bytes(32))
    rp_id = _resolve_rp_id(headers)
    expires_at = now + _WEBAUTHN_CHALLENGE_TTL_SEC

    with _WEBAUTHN_LOCK:
        _prune_webauthn_challenges(now)
        _WEBAUTHN_CHALLENGES[challenge_id] = {
            "challenge": challenge,
            "action": action,
            "target_role": target_role,
            "rp_id": rp_id,
            "expires_at": expires_at,
        }
        allow_credentials = (
            [cid for cid, cred in _WEBAUTHN_CREDENTIALS.items() if target_role in cred["roles"]]
            if action == "get"
            else []
        )

    return 200, {
        "challenge_id": challenge_id,
        "challenge": challenge,
        "rp_id": rp_id,
        "rp_name": "Omni-Sentinel Governance Console",
        "timeout": 60000,
        "allow_credentials": allow_credentials,
        "expires_at_utc": datetime.fromtimestamp(expires_at, tz=timezone.utc).isoformat(),
    }


def _handle_webauthn_verify(headers: Any, body: Dict[str, Any]) -> Tuple[int, Dict[str, Any]]:
    action = str(body.get("action") or "").strip().lower()
    challenge_id = str(body.get("challenge_id") or "").strip()
    target_role = str(body.get("targetRole") or "").strip().upper()
    credential_id = str(body.get("credential_id") or "").strip()
    client_data_b64 = str(body.get("client_data_json") or "").strip()
    auth_data_b64 = str(body.get("authenticator_data") or "").strip()
    signature_b64 = str(body.get("signature") or "").strip()

    if action not in ("create", "get") or not challenge_id or not target_role or not credential_id or not client_data_b64:
        return 400, {"verified": False, "message": "Missing required WebAuthn verification fields."}

    with _WEBAUTHN_LOCK:
        record = _WEBAUTHN_CHALLENGES.pop(challenge_id, None)

    if not record or record["expires_at"] <= time.time():
        return 401, {"verified": False, "message": "WebAuthn challenge is missing, already used, or expired."}
    if record["action"] != action or record["target_role"] != target_role:
        return 401, {"verified": False, "message": "WebAuthn challenge does not match requested action or role."}

    try:
        client_data = json.loads(_b64url_decode(client_data_b64).decode("utf-8"))
    except Exception:
        return 400, {"verified": False, "message": "Invalid clientDataJSON encoding."}

    expected_type = "webauthn.create" if action == "create" else "webauthn.get"
    if client_data.get("type") != expected_type:
        return 401, {"verified": False, "message": f"Unexpected WebAuthn type '{client_data.get('type')}'."}
    if not hmac.compare_digest(str(client_data.get("challenge") or ""), record["challenge"]):
        return 401, {"verified": False, "message": "WebAuthn challenge mismatch."}

    origin_raw = str(client_data.get("origin") or "").strip()
    parsed_origin = urlparse(origin_raw)
    req_origin = str(headers.get("Origin") or "").strip()
    origin_host = parsed_origin.hostname or ""
    rp_id = record["rp_id"]
    is_secure = parsed_origin.scheme == "https" or origin_host in ("localhost", "127.0.0.1")
    matches_rp = origin_host == rp_id or origin_host.endswith(f".{rp_id}")
    matches_hdr = (not req_origin) or (origin_raw == req_origin)
    origin_matched = bool(is_secure and matches_rp and matches_hdr)
    if not origin_matched:
        return 401, {
            "verified": False,
            "origin_matched": False,
            "message": f"WebAuthn origin '{origin_raw}' does not match RP ID '{rp_id}'.",
        }

    user_present = False
    user_verified = False
    sign_count = 0
    if action == "get" and not auth_data_b64:
        return 400, {"verified": False, "message": "Missing authenticatorData for WebAuthn assertion."}
    if auth_data_b64:
        try:
            auth_data = _b64url_decode(auth_data_b64)
        except Exception:
            return 400, {"verified": False, "message": "Invalid authenticatorData encoding."}
        if len(auth_data) < 37:
            return 400, {"verified": False, "message": "authenticatorData is truncated (< 37 bytes)."}
        expected_rp_hash = hashlib.sha256(rp_id.encode("utf-8")).digest()
        if not hmac.compare_digest(auth_data[:32], expected_rp_hash):
            return 401, {"verified": False, "message": "RP ID hash mismatch in authenticatorData."}
        flags = auth_data[32]
        user_present = bool(flags & 0x01)
        user_verified = bool(flags & 0x04)
        sign_count = struct.unpack(">I", auth_data[33:37])[0]
        if not user_present:
            return 401, {
                "verified": False,
                "user_present": False,
                "message": "User Presence (UP) flag was not asserted by the authenticator.",
            }

    label_raw = str(body.get("label") or "").strip()[:80]
    attachment = "platform" if body.get("attachment") == "platform" else "cross-platform"
    now_iso = datetime.now(timezone.utc).isoformat()
    with _WEBAUTHN_LOCK:
        if action == "create":
            existing = _WEBAUTHN_CREDENTIALS.get(credential_id)
            if existing:
                if existing.get("revoked"):
                    _record_webauthn_audit("ASSERT_REJECTED", credential_id, target_role, "Attempted to reuse revoked credential ID.")
                    return 403, {"verified": False, "message": "This security key was revoked. Use a different key or authenticator."}
                existing["roles"].add(target_role)
                existing["sign_count"] = max(existing["sign_count"], sign_count)
                existing["last_used_at_utc"] = now_iso
                if label_raw:
                    existing["label"] = label_raw
            else:
                _WEBAUTHN_CREDENTIALS[credential_id] = {
                    "credential_id": credential_id,
                    "label": label_raw or ("Platform Biometric Passkey" if attachment == "platform" else "Hardware Security Key"),
                    "attachment": attachment,
                    "roles": {target_role},
                    "sign_count": sign_count,
                    "user_verified_on_enroll": user_verified,
                    "created_at_utc": now_iso,
                    "last_used_at_utc": now_iso,
                    "revoked": False,
                    "revoked_at_utc": None,
                }
            _record_webauthn_audit("ENROLL", credential_id, target_role, f"Enrolled {attachment} key ({label_raw or 'unnamed'}).")
        else:
            registered = _WEBAUTHN_CREDENTIALS.get(credential_id)
            if not registered:
                _record_webauthn_audit("ASSERT_REJECTED", credential_id, target_role, "Unregistered credential presented.")
                return 401, {"verified": False, "message": "Security key is not enrolled on this server. Enroll it first."}
            if registered.get("revoked"):
                _record_webauthn_audit("ASSERT_REJECTED", credential_id, target_role, "Revoked credential presented.")
                return 401, {"verified": False, "message": "Security key has been revoked and cannot escalate roles."}
            if target_role not in registered["roles"]:
                _record_webauthn_audit("ASSERT_REJECTED", credential_id, target_role, f"Key lacks role {target_role}.")
                return 403, {"verified": False, "message": f"Security key is not authorized for role {target_role}. Enroll it for {target_role} first."}
            if not signature_b64:
                _record_webauthn_audit("ASSERT_REJECTED", credential_id, target_role, "Missing assertion signature.")
                return 400, {"verified": False, "message": "Missing WebAuthn assertion signature."}
            if (registered["sign_count"] > 0 or sign_count > 0) and sign_count <= registered["sign_count"]:
                _record_webauthn_audit("ASSERT_REJECTED", credential_id, target_role, "Signature counter did not advance.")
                return 401, {"verified": False, "message": "Authenticator signature counter did not advance (possible cloned key)."}
            registered["sign_count"] = sign_count
            registered["last_used_at_utc"] = now_iso
            _record_webauthn_audit("ASSERT_OK", credential_id, target_role, f"Verified assertion (UV={user_verified}, signCount={sign_count}).")

    token, expires_at_utc = _issue_webauthn_escalation_token(target_role, credential_id, user_verified)
    return 200, {
        "verified": True,
        "action": action,
        "role": target_role,
        "credential_id": credential_id,
        "user_present": user_present,
        "user_verified": user_verified,
        "origin_matched": origin_matched,
        "rp_id": rp_id,
        "escalation_token": token,
        "expires_at_utc": expires_at_utc,
        "verification_level": "WEBAUTHN_CHALLENGE_ORIGIN_FLAGS_RPID_CHECK",
        "message": (
            f"Security key enrolled for {target_role} (challenge, origin, RP ID hash & flags verified). "
            "Full COSE/ECDSA P-256 signature verification requires a dedicated WebAuthn server library in production."
            if action == "create"
            else f"Hardware key assertion accepted for {target_role} (challenge, origin, RP ID hash, UP/UV flags & signCount verified). "
            "Full COSE/ECDSA P-256 signature verification requires a dedicated WebAuthn server library in production."
        ),
    }


def _handle_webauthn_list_credentials() -> Tuple[int, Dict[str, Any]]:
    with _WEBAUTHN_LOCK:
        creds = [
            {
                "credential_id": c["credential_id"],
                "label": c.get("label", "Security Key"),
                "attachment": c.get("attachment", "cross-platform"),
                "roles": sorted(list(c["roles"])),
                "sign_count": c["sign_count"],
                "user_verified_on_enroll": bool(c.get("user_verified_on_enroll", False)),
                "created_at_utc": c["created_at_utc"],
                "last_used_at_utc": c.get("last_used_at_utc"),
                "revoked": bool(c.get("revoked", False)),
                "revoked_at_utc": c.get("revoked_at_utc"),
            }
            for c in _WEBAUTHN_CREDENTIALS.values()
        ]
        audit_slice = list(_WEBAUTHN_AUDIT_LOG[:50])
    return 200, {
        "credentials": creds,
        "active_count": sum(1 for c in creds if not c["revoked"]),
        "revoked_count": sum(1 for c in creds if c["revoked"]),
        "audit_log": audit_slice,
        "verification_level": "WEBAUTHN_CHALLENGE_ORIGIN_FLAGS_RPID_CHECK",
    }


def _handle_webauthn_revoke_credential(body: Dict[str, Any]) -> Tuple[int, Dict[str, Any]]:
    credential_id = str(body.get("credential_id") or "").strip()
    reason = str(body.get("reason") or "Revoked by operator").strip()[:120]
    if not credential_id:
        return 400, {"revoked": False, "message": "Missing credential_id."}
    with _WEBAUTHN_LOCK:
        existing = _WEBAUTHN_CREDENTIALS.get(credential_id)
        if not existing:
            return 404, {"revoked": False, "message": "Security key not found."}
        existing["revoked"] = True
        existing["revoked_at_utc"] = datetime.now(timezone.utc).isoformat()
        _record_webauthn_audit("REVOKE", credential_id, ",".join(sorted(existing["roles"])), reason)
        label = existing.get("label", "Security Key")
        revoked_at = existing["revoked_at_utc"]
    return 200, {
        "revoked": True,
        "credential_id": credential_id,
        "revoked_at_utc": revoked_at,
        "message": f"Security key '{label}' revoked. Any active escalation tokens minted from it are now invalidated.",
    }


def _authorize_request(headers: Any, required_scope: Optional[str]) -> Tuple[int, Dict[str, Any]]:
    auth_header = str(headers.get("Authorization") or "").strip()
    provided = auth_header[7:].strip() if auth_header.lower().startswith("bearer ") else ""
    if provided.startswith("we."):
        ok, esc = _verify_webauthn_escalation_token(provided)
        if not ok:
            return 401, {
                "authenticated": False,
                "auth_mode": "WEBAUTHN_ESCALATION",
                "scopes": [],
                "message": esc.get("reason", "Invalid escalation token."),
            }
        granted = list(esc.get("scopes") or [])
        if required_scope and required_scope not in granted and "*" not in granted:
            return 403, {
                "authenticated": False,
                "auth_mode": "WEBAUTHN_ESCALATION",
                "role": esc["role"],
                "scopes": granted,
                "message": f"Escalated role {esc['role']} lacks required scope '{required_scope}'.",
            }
        return 200, {
            "authenticated": True,
            "auth_mode": "WEBAUTHN_ESCALATION",
            "role": esc["role"],
            "subject": esc.get("subject"),
            "scopes": granted,
            "message": f"Authenticated via WebAuthn escalation as {esc['role']}.",
        }

    configured = _load_configured_tokens()
    enforced = bool(configured) or os.environ.get("OMNI_SENTINEL_ENFORCE_AUTH", "0") == "1"
    if not enforced:
        return 200, {
            "authenticated": True,
            "auth_mode": "PREVIEW_UNCONFIGURED",
            "role": "PREVIEW",
            "scopes": ROLE_SCOPES["REGULATOR"],
            "message": "Preview mode: set OMNI_SENTINEL_OPERATOR_TOKEN or OMNI_SENTINEL_API_TOKENS_JSON to enforce bearer RBAC.",
        }

    if not auth_header.lower().startswith("bearer "):
        return 401, {
            "authenticated": False,
            "auth_mode": "ENFORCED",
            "scopes": [],
            "message": "Missing Authorization: Bearer <token> header.",
        }
    if not provided:
        return 401, {
            "authenticated": False,
            "auth_mode": "ENFORCED",
            "scopes": [],
            "message": "Empty bearer token.",
        }

    matched: Optional[Dict[str, Any]] = None
    for entry in configured:
        if hmac.compare_digest(provided.encode("utf-8"), str(entry["token"]).encode("utf-8")):
            matched = entry
            break

    if not matched:
        return 401, {
            "authenticated": False,
            "auth_mode": "ENFORCED",
            "scopes": [],
            "message": "Invalid operator bearer token.",
        }

    granted_scopes = list(matched.get("scopes") or [])
    if required_scope and required_scope not in granted_scopes and "*" not in granted_scopes:
        return 403, {
            "authenticated": False,
            "auth_mode": "ENFORCED",
            "role": matched["role"],
            "scopes": granted_scopes,
            "message": f"Token role {matched['role']} lacks required scope '{required_scope}'.",
        }

    return 200, {
        "authenticated": True,
        "auth_mode": "ENFORCED",
        "role": matched["role"],
        "subject": matched.get("subject"),
        "scopes": granted_scopes,
        "message": f"Authenticated as {matched['role']}.",
    }


class VardataApiHandler(BaseHTTPRequestHandler):
    def _send_json(self, status_code: int, payload: Any) -> None:
        raw = json.dumps(payload).encode("utf-8")
        self.send_response(status_code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Cache-Control", "no-store")
        allowed_origin = _resolve_cors_origin(self.headers.get("Origin"))
        if allowed_origin:
            self.send_header("Access-Control-Allow-Origin", allowed_origin)
            self.send_header("Vary", "Origin")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Requested-With")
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
        parsed_url = urlparse(self.path)
        path = parsed_url.path.rstrip("/")
        try:
            if path in ("/api/vardata/health", "/health"):
                self._send_json(
                    200,
                    {"status": "ok", "service": "sentinel_vardata_api", "utc": datetime.now(timezone.utc).isoformat()},
                )
                return
            if path == "/api/vardata/auth/verify":
                qs = parse_qs(parsed_url.query)
                req_scope = (qs.get("scope") or [None])[0]
                code, auth_payload = _authorize_request(self.headers, req_scope)
                self._send_json(code, auth_payload)
                return
            if path in GET_ROUTE_SCOPES:
                code, auth_payload = _authorize_request(self.headers, GET_ROUTE_SCOPES[path])
                if code != 200:
                    self._send_json(code, auth_payload)
                    return
            if path == "/api/vardata/overview":
                self._send_json(200, get_overview_payload(refresh_validator=True))
            elif path == "/api/vardata/worm-validation":
                self._send_json(200, get_worm_validation_payload(refresh=True))
            elif path == "/api/vardata/tee-status":
                self._send_json(200, get_tee_status_payload(refresh=False))
            elif path == "/api/vardata/gsri-monitor":
                self._send_json(200, get_gsri_monitor_payload())
            elif path == "/api/vardata/schedule-verification":
                self._send_json(200, get_schedule_verification_payload())
            elif path == "/api/vardata/auth/webauthn/credentials":
                code, resp = _handle_webauthn_list_credentials()
                self._send_json(code, resp)
            elif path == "/api/vardata/attestation/validation":
                self._send_json(200, tee_tpm_attestation_validator.get_latest_validation_report())
            else:
                self._send_json(404, {"error": f"Unknown GET endpoint: {path}"})
        except Exception as exc:
            self._send_json(500, {"error": str(exc)})

    def do_POST(self) -> None:
        path = urlparse(self.path).path.rstrip("/")
        if path in POST_ROUTE_SCOPES:
            code, auth_payload = _authorize_request(self.headers, POST_ROUTE_SCOPES[path])
            if code != 200:
                self._send_json(code, auth_payload)
                return
        body = self._read_json_body()
        try:
            if path == "/api/vardata/auth/webauthn/challenge":
                code, resp = _handle_webauthn_challenge(self.headers, body)
                self._send_json(code, resp)
            elif path == "/api/vardata/auth/webauthn/verify":
                code, resp = _handle_webauthn_verify(self.headers, body)
                self._send_json(code, resp)
            elif path == "/api/vardata/auth/webauthn/revoke":
                code, auth_payload = _authorize_request(self.headers, "monitoring:write")
                if code != 200:
                    self._send_json(code, auth_payload)
                    return
                code, resp = _handle_webauthn_revoke_credential(body)
                self._send_json(code, resp)
            elif path == "/api/vardata/attestation/validate":
                code, auth_payload = _authorize_request(self.headers, "monitoring:write")
                if code != 200:
                    self._send_json(code, auth_payload)
                    return
                self._send_json(
                    200,
                    tee_tpm_attestation_validator.run_validation_cycle(
                        max_quote_latency_ms=float(body.get("maxQuoteLatencyMs", 5.0)),
                        simulate_deviation_node=body.get("simulateDeviationNode"),
                        persist_report=not bool(body.get("simulateDeviationNode")),
                    ),
                )
            elif path == "/api/vardata/remediate/worm-commit":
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
            "attestation-validation",
            "attestation-validate",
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
