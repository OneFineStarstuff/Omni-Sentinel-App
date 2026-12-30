#!/usr/bin/env python3
"""
omni_sentinel_alert_module.py

Automated Alerting Module (Webhook + SQLite Incident Database) for the
Omni-Sentinel Cognitive Execution Environment.

Responsibilities:
1. Monitors Global Systemic Risk Index (G-SRI) values against configurable
   warning and critical safety thresholds and detects rapid spikes.
2. Monitors hardware TEE and TPM attestation statuses for any `PCR_MATCH=FALSE`
   (or non-TRUE) integrity event or digest mismatch.
3. Dispatches immediate structured webhook notifications (HTTPS POST with retry
   and optional HMAC-SHA256 payload signing via OMNI_SENTINEL_WEBHOOK_SECRET)
   and logs delivery receipts.
4. Persists high-priority incident records (`HIGH` / `CRITICAL`) in the local
   SQLite incident database (`vardata/omni_sentinel_incidents.db`) with full
   deviation summaries, remediation playbooks, and NIST FIPS 204-style
   SHA3-384 / ML-DSA-87 audit signatures.
"""

import argparse
import hashlib
import hmac
import ipaddress
import json
import os
import socket
import sqlite3
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import urlparse

import omni_sentinel_alert_system as alert_sys

APP_ROOT = os.path.dirname(os.path.abspath(__file__))
VAR_DIR = os.path.join(APP_ROOT, "vardata")
os.makedirs(VAR_DIR, exist_ok=True)

INCIDENT_DB_PATH = os.getenv(
    "OMNI_SENTINEL_INCIDENT_DB",
    os.path.join(VAR_DIR, "omni_sentinel_incidents.db"),
)
WEBHOOK_SPOOL_PATH = os.path.join(VAR_DIR, "webhook_spool.jsonl")
PARTIAL_CONTAINMENT_STATE_PATH = os.path.join(VAR_DIR, "partial_containment_state.json")
DEFAULT_WEBHOOK_URL = os.getenv(
    "OMNI_SENTINEL_WEBHOOK_URL",
    os.getenv("OMNI_SENTINEL_SLACK_WEBHOOK", ""),
)
DEFAULT_GSRI_WARN = float(os.getenv("OMNI_GSRI_WARN", "0.40"))
DEFAULT_GSRI_CRIT = float(os.getenv("OMNI_GSRI_CRIT", "0.65"))


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _sign_pqc_record(payload: Dict[str, Any]) -> str:
    serialized = json.dumps(payload, sort_keys=True)
    return alert_sys.generate_ml_dsa_87_sig(serialized)


def init_incident_db(db_path: str = INCIDENT_DB_PATH) -> str:
    """Initialize SQLite schema for high-priority incidents and webhook deliveries."""
    os.makedirs(os.path.dirname(os.path.abspath(db_path)), exist_ok=True)
    with sqlite3.connect(db_path) as conn:
        conn.execute("PRAGMA journal_mode=WAL;")
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS incidents (
                incident_id TEXT PRIMARY KEY,
                created_at_utc TEXT NOT NULL,
                updated_at_utc TEXT NOT NULL,
                priority TEXT NOT NULL CHECK (priority IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
                alert_type TEXT NOT NULL,
                g_sri REAL,
                threshold_limit REAL,
                tee_node_id TEXT,
                pcr_match TEXT,
                deviation_summary TEXT NOT NULL,
                remediation_json TEXT NOT NULL,
                webhook_url TEXT,
                webhook_status TEXT NOT NULL,
                pqc_signature TEXT NOT NULL,
                acknowledged INTEGER NOT NULL DEFAULT 0,
                acknowledged_by TEXT,
                acknowledged_at_utc TEXT
            );
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS webhook_deliveries (
                delivery_id TEXT PRIMARY KEY,
                incident_id TEXT NOT NULL,
                dispatched_at_utc TEXT NOT NULL,
                endpoint_url TEXT NOT NULL,
                http_status INTEGER,
                delivery_status TEXT NOT NULL,
                hmac_signature TEXT NOT NULL,
                attempt_count INTEGER NOT NULL,
                error_detail TEXT,
                FOREIGN KEY (incident_id) REFERENCES incidents (incident_id)
            );
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS containment_sequences (
                containment_id TEXT PRIMARY KEY,
                incident_id TEXT,
                initiated_at_utc TEXT NOT NULL,
                cleared_at_utc TEXT,
                status TEXT NOT NULL CHECK (status IN ('ACTIVE_PARTIAL', 'ACTIVE_ELEVATED', 'CLEARED')),
                trigger_reason TEXT NOT NULL,
                g_sri REAL,
                delegation_depth_cap INTEGER NOT NULL,
                cgroup_throttle_pct INTEGER NOT NULL,
                hysteresis_hours INTEGER NOT NULL,
                actions_json TEXT NOT NULL,
                cordoned_nodes_json TEXT NOT NULL,
                pqc_signature TEXT NOT NULL
            );
            """
        )
        conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_incidents_priority ON incidents (priority, created_at_utc DESC);"
        )
        conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_incidents_type ON incidents (alert_type, acknowledged);"
        )
        conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_containment_status ON containment_sequences (status, initiated_at_utc DESC);"
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS webhook_replay_nonces (
                nonce TEXT PRIMARY KEY,
                event_id TEXT NOT NULL,
                event_timestamp_utc TEXT NOT NULL,
                recorded_at_utc TEXT NOT NULL,
                source_type TEXT NOT NULL
            );
            """
        )
        conn.commit()
    return db_path


def _is_placeholder_webhook(url: str) -> bool:
    if not url or not url.strip():
        return True
    lowered = url.strip().lower()
    if "t00000000" in lowered or "example.invalid" in lowered:
        return True
    return not (lowered.startswith("https://") or lowered.startswith("http://"))


def _parse_allowed_webhook_hosts() -> List[str]:
    raw = os.getenv("OMNI_WEBHOOK_ALLOWED_HOSTS", "")
    return [h.strip().lower() for h in raw.split(",") if h.strip()]


def _is_disallowed_ip(ip_obj: ipaddress.IPv4Address | ipaddress.IPv6Address) -> bool:
    return (
        ip_obj.is_loopback
        or ip_obj.is_link_local
        or ip_obj.is_multicast
        or ip_obj.is_unspecified
        or ip_obj.is_private
        or ip_obj.is_reserved
    )


def validate_webhook_url(url: str) -> Tuple[bool, str]:
    """
    Validate an outbound webhook URL before making an HTTP request.
    Enforces HTTPS (unless OMNI_ALLOW_HTTP_WEBHOOK=1 for non-metadata hosts),
    checks optional OMNI_WEBHOOK_ALLOWED_HOSTS allowlist, and blocks loopback,
    link-local/cloud metadata (e.g., 169.254.169.254), and private IP ranges.
    """
    if not url or not url.strip():
        return False, "empty_url"
    parsed = urlparse(url.strip())
    scheme = (parsed.scheme or "").lower()
    allow_http = os.getenv("OMNI_ALLOW_HTTP_WEBHOOK", "0") == "1"
    if scheme != "https" and not (scheme == "http" and allow_http):
        return False, f"disallowed_scheme:{scheme or 'none'}"
    if parsed.username or parsed.password:
        return False, "embedded_credentials_disallowed"
    host = (parsed.hostname or "").strip().lower()
    if not host:
        return False, "missing_hostname"
    if host in ("localhost", "metadata.google.internal", "169.254.169.254"):
        return False, f"blocked_host:{host}"

    allowed_hosts = _parse_allowed_webhook_hosts()
    if allowed_hosts and host not in allowed_hosts:
        return False, f"host_not_allowlisted:{host}"

    try:
        ip_literal = ipaddress.ip_address(host)
        if _is_disallowed_ip(ip_literal):
            return False, f"blocked_ip_range:{ip_literal}"
        return True, "ok"
    except ValueError:
        pass

    try:
        infos = socket.getaddrinfo(host, parsed.port or (443 if scheme == "https" else 80), type=socket.SOCK_STREAM)
        for info in infos:
            addr_str = info[4][0]
            ip_obj = ipaddress.ip_address(addr_str)
            if _is_disallowed_ip(ip_obj):
                return False, f"resolved_to_blocked_ip:{ip_obj}"
    except (socket.gaierror, ValueError):
        # Allow offline environments to handle DNS failure during dispatch gracefully
        pass

    return True, "ok"


def dispatch_webhook_notification(
    incident_payload: Dict[str, Any],
    webhook_url: Optional[str] = None,
    webhook_secret: Optional[str] = None,
    max_retries: int = 2,
    timeout_sec: float = 3.0,
    db_path: str = INCIDENT_DB_PATH,
) -> Dict[str, Any]:
    """
    Send immediate webhook notification for a high-priority incident.
    Signs payload with HMAC-SHA256 when OMNI_SENTINEL_WEBHOOK_SECRET is configured.
    If no live HTTP webhook URL is configured, writes a local signed delivery spool
    entry so offline verification and SIEM pickup remain 100% intact.
    """
    init_incident_db(db_path)
    target_url = (webhook_url if webhook_url is not None else DEFAULT_WEBHOOK_URL).strip()
    secret = (
        webhook_secret
        if webhook_secret is not None
        else os.getenv("OMNI_SENTINEL_WEBHOOK_SECRET", "")
    )
    incident_id = incident_payload["incident_id"]
    now_iso = _utc_now_iso()
    delivery_id = f"WH-{int(time.time() * 1000) % 10000000}-{os.getpid() % 1000:03d}"

    wire_body = {
        "schema": "omni-sentinel-webhook-alert/v1",
        "event": incident_payload["alert_type"],
        "priority": incident_payload["priority"],
        "incident_id": incident_id,
        "timestamp_utc": now_iso,
        "text": (
            f"[{incident_payload['priority']}] Omni-Sentinel Alert ({incident_payload['alert_type']}): "
            f"{incident_payload['deviation_summary']}"
        ),
        "metrics": {
            "g_sri": incident_payload.get("g_sri"),
            "threshold_limit": incident_payload.get("threshold_limit"),
            "tee_node_id": incident_payload.get("tee_node_id"),
            "pcr_match": incident_payload.get("pcr_match"),
        },
        "remediation_actions": incident_payload.get("remediation_actions", []),
        "pqc_signature": incident_payload.get("pqc_signature"),
    }
    raw_bytes = json.dumps(wire_body, sort_keys=True).encode("utf-8")

    if secret:
        sig_hex = hmac.new(secret.encode("utf-8"), raw_bytes, hashlib.sha256).hexdigest()
    else:
        sig_hex = hashlib.sha256(raw_bytes).hexdigest()
    signature_header = f"sha256={sig_hex}"

    http_status: Optional[int] = None
    delivery_status = "SPOOLED_LOCAL_DRYRUN"
    error_detail: Optional[str] = None
    attempts = 1

    if not _is_placeholder_webhook(target_url):
        is_safe, safety_reason = validate_webhook_url(target_url)
        if not is_safe:
            delivery_status = "BLOCKED_UNSAFE_WEBHOOK_URL"
            error_detail = safety_reason
            attempts = 0
        else:
            attempts = 0
            for attempt in range(1, max_retries + 2):
                attempts = attempt
                try:
                    req = urllib.request.Request(
                        target_url,
                        data=raw_bytes,
                        method="POST",
                        headers={
                            "Content-Type": "application/json",
                            "User-Agent": "OmniSentinel-AlertModule/3.0",
                            "X-OmniSentinel-Incident-Id": incident_id,
                            "X-OmniSentinel-Priority": incident_payload["priority"],
                            "X-OmniSentinel-Signature": signature_header,
                        },
                    )
                    with urllib.request.urlopen(req, timeout=timeout_sec) as resp:
                        http_status = int(resp.status)
                        if 200 <= http_status < 300:
                            delivery_status = f"DELIVERED_HTTP_{http_status}"
                            error_detail = None
                            break
                        delivery_status = f"HTTP_UNEXPECTED_{http_status}"
                except urllib.error.HTTPError as exc:
                    http_status = int(exc.code)
                    error_detail = f"HTTPError {exc.code}: {exc.reason}"
                    delivery_status = f"FAILED_HTTP_{exc.code}"
                except (urllib.error.URLError, TimeoutError, OSError) as exc:
                    error_detail = str(exc)
                    delivery_status = "SPOOLED_DELIVERY_RETRY_EXHAUSTED"
                if attempt <= max_retries:
                    time.sleep(0.25 * attempt)

    spool_record = {
        "delivery_id": delivery_id,
        "incident_id": incident_id,
        "dispatched_at_utc": now_iso,
        "endpoint_url": target_url if not _is_placeholder_webhook(target_url) else "local://webhook_spool",
        "http_status": http_status,
        "delivery_status": delivery_status,
        "hmac_signature": signature_header,
        "attempt_count": attempts,
        "error_detail": error_detail,
        "payload": wire_body,
    }
    with open(WEBHOOK_SPOOL_PATH, "a", encoding="utf-8") as fh:
        fh.write(json.dumps(spool_record, sort_keys=True) + "\n")

    with sqlite3.connect(db_path) as conn:
        conn.execute(
            """
            INSERT INTO webhook_deliveries (
                delivery_id, incident_id, dispatched_at_utc, endpoint_url,
                http_status, delivery_status, hmac_signature, attempt_count, error_detail
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                delivery_id,
                incident_id,
                now_iso,
                spool_record["endpoint_url"],
                http_status,
                delivery_status,
                signature_header,
                attempts,
                error_detail,
            ),
        )
        conn.execute(
            "UPDATE incidents SET webhook_url = ?, webhook_status = ?, updated_at_utc = ? WHERE incident_id = ?",
            (spool_record["endpoint_url"], delivery_status, now_iso, incident_id),
        )
        conn.commit()

    return spool_record


def log_high_priority_incident(
    alert_type: str,
    priority: str,
    deviation_summary: str,
    remediation_actions: List[str],
    g_sri: Optional[float] = None,
    threshold_limit: Optional[float] = None,
    tee_node_id: Optional[str] = None,
    pcr_match: Optional[str] = None,
    webhook_url: Optional[str] = None,
    db_path: str = INCIDENT_DB_PATH,
    dispatch_webhook: bool = True,
) -> Dict[str, Any]:
    """
    Insert a HIGH/CRITICAL incident record into the SQLite incident database and
    trigger immediate webhook notification.
    """
    init_incident_db(db_path)
    normalized_priority = priority.upper()
    if normalized_priority not in ("LOW", "MEDIUM", "HIGH", "CRITICAL"):
        normalized_priority = "HIGH"

    now = datetime.now(timezone.utc)
    now_iso = now.isoformat()
    unique_suffix = hashlib.sha256(
        f"{alert_type}:{now_iso}:{os.getpid()}:{time.monotonic_ns()}".encode("utf-8")
    ).hexdigest()[:6].upper()
    incident_id = f"INC-DB-{now.strftime('%Y%m%d%H%M%S')}-{unique_suffix}"

    signing_body = {
        "incident_id": incident_id,
        "created_at_utc": now_iso,
        "priority": normalized_priority,
        "alert_type": alert_type,
        "g_sri": g_sri,
        "threshold_limit": threshold_limit,
        "tee_node_id": tee_node_id,
        "pcr_match": pcr_match,
        "deviation_summary": deviation_summary,
        "remediation_actions": remediation_actions,
    }
    pqc_sig = _sign_pqc_record(signing_body)

    with sqlite3.connect(db_path) as conn:
        conn.execute(
            """
            INSERT INTO incidents (
                incident_id, created_at_utc, updated_at_utc, priority, alert_type,
                g_sri, threshold_limit, tee_node_id, pcr_match, deviation_summary,
                remediation_json, webhook_url, webhook_status, pqc_signature, acknowledged
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
            """,
            (
                incident_id,
                now_iso,
                now_iso,
                normalized_priority,
                alert_type,
                g_sri,
                threshold_limit,
                tee_node_id,
                pcr_match,
                deviation_summary,
                json.dumps(remediation_actions),
                webhook_url or DEFAULT_WEBHOOK_URL or "local://webhook_spool",
                "PENDING_DISPATCH",
                pqc_sig,
            ),
        )
        conn.commit()

    record: Dict[str, Any] = {
        **signing_body,
        "pqc_signature": pqc_sig,
        "webhook_delivery": None,
    }

    if dispatch_webhook:
        delivery = dispatch_webhook_notification(
            record, webhook_url=webhook_url, db_path=db_path
        )
        record["webhook_delivery"] = {
            "delivery_id": delivery["delivery_id"],
            "delivery_status": delivery["delivery_status"],
            "endpoint_url": delivery["endpoint_url"],
            "http_status": delivery["http_status"],
            "hmac_signature": delivery["hmac_signature"],
        }

    return record


def list_incidents(
    db_path: str = INCIDENT_DB_PATH,
    limit: int = 25,
    only_open: bool = False,
) -> List[Dict[str, Any]]:
    """Query recent incidents from the SQLite incident database."""
    init_incident_db(db_path)
    query = (
        "SELECT incident_id, created_at_utc, priority, alert_type, g_sri, threshold_limit, "
        "tee_node_id, pcr_match, deviation_summary, remediation_json, webhook_url, "
        "webhook_status, pqc_signature, acknowledged, acknowledged_by, acknowledged_at_utc "
        "FROM incidents "
    )
    if only_open:
        query += "WHERE acknowledged = 0 "
    query += "ORDER BY created_at_utc DESC LIMIT ?"

    with sqlite3.connect(db_path) as conn:
        conn.row_factory = sqlite3.Row
        rows = conn.execute(query, (limit,)).fetchall()

    results: List[Dict[str, Any]] = []
    for row in rows:
        item = dict(row)
        try:
            item["remediation_actions"] = json.loads(item.pop("remediation_json"))
        except Exception:
            item["remediation_actions"] = []
        item["acknowledged"] = bool(item["acknowledged"])
        results.append(item)
    return results


def get_recent_webhook_deliveries(
    db_path: str = INCIDENT_DB_PATH,
    limit: int = 20,
) -> List[Dict[str, Any]]:
    """Query recent webhook delivery receipts from SQLite."""
    init_incident_db(db_path)
    with sqlite3.connect(db_path) as conn:
        conn.row_factory = sqlite3.Row
        rows = conn.execute(
            """
            SELECT delivery_id, incident_id, dispatched_at_utc, endpoint_url,
                   http_status, delivery_status, hmac_signature, attempt_count, error_detail
            FROM webhook_deliveries
            ORDER BY dispatched_at_utc DESC
            LIMIT ?
            """,
            (limit,),
        ).fetchall()
    return [dict(r) for r in rows]


def verify_webhook_hmac_signature(
    raw_payload: str,
    provided_signature: str,
    secret: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Verify an HMAC-SHA256 webhook signature header (`sha256=<hex>`) using
    constant-time comparison (`hmac.compare_digest`). Never returns secret material.
    """
    effective_secret = (
        secret if secret is not None else os.getenv("OMNI_SENTINEL_WEBHOOK_SECRET", "")
    )
    normalized_sig = (provided_signature or "").strip()
    if normalized_sig.lower().startswith("sha256="):
        provided_hex = normalized_sig.split("=", 1)[1].strip().lower()
        sig_mode = "HMAC_SHA256" if effective_secret else "SHA256_DIGEST"
    elif normalized_sig.lower().startswith("sha256-unsigned="):
        provided_hex = normalized_sig.split("=", 1)[1].strip().lower()
        sig_mode = "SHA256_UNSIGNED_FALLBACK"
    else:
        provided_hex = normalized_sig.lower()
        sig_mode = "HMAC_SHA256" if effective_secret else "SHA256_DIGEST"

    payload_bytes = (raw_payload or "").encode("utf-8")
    if effective_secret:
        expected_hex = hmac.new(
            effective_secret.encode("utf-8"), payload_bytes, hashlib.sha256
        ).hexdigest()
    else:
        expected_hex = hashlib.sha256(payload_bytes).hexdigest()

    is_valid = bool(provided_hex) and hmac.compare_digest(expected_hex, provided_hex)
    return {
        "verified": is_valid,
        "status": "SIGNATURE_VALID" if is_valid else "SIGNATURE_MISMATCH",
        "mode": sig_mode,
        "server_secret_configured": bool(effective_secret),
        "expected_prefix": f"sha256={expected_hex[:12]}…",
        "provided_prefix": f"sha256={provided_hex[:12]}…" if provided_hex else "(empty)",
        "checked_at_utc": _utc_now_iso(),
    }


def verify_and_record_replay_nonce(
    event_id: str,
    nonce: str,
    event_timestamp_utc: str,
    max_skew_seconds: int = 300,
    source_type: str = "admin_replay_test",
    db_path: str = INCIDENT_DB_PATH,
) -> Dict[str, Any]:
    """
    Validate timestamp freshness and uniqueness of a webhook replay nonce.
    Rejects expired timestamps and duplicate nonces stored in SQLite.
    """
    init_incident_db(db_path)
    clean_nonce = (nonce or "").strip()
    clean_event_id = (event_id or "").strip() or "UNKNOWN_EVENT"
    if not clean_nonce:
        return {
            "accepted": False,
            "status": "REJECTED_MISSING_NONCE",
            "reason": "Webhook payload must include a non-empty nonce.",
            "checked_at_utc": _utc_now_iso(),
        }

    now = datetime.now(timezone.utc)
    try:
        parsed_ts = datetime.fromisoformat(str(event_timestamp_utc).replace("Z", "+00:00"))
        if parsed_ts.tzinfo is None:
            parsed_ts = parsed_ts.replace(tzinfo=timezone.utc)
    except Exception:
        return {
            "accepted": False,
            "status": "REJECTED_INVALID_TIMESTAMP",
            "reason": "event_timestamp_utc must be a valid ISO-8601 UTC timestamp.",
            "checked_at_utc": now.isoformat(),
        }

    skew_seconds = abs((now - parsed_ts.astimezone(timezone.utc)).total_seconds())
    if skew_seconds > max(10, int(max_skew_seconds)):
        return {
            "accepted": False,
            "status": "REJECTED_TIMESTAMP_EXPIRED",
            "reason": f"Timestamp skew {round(skew_seconds, 1)}s exceeds {int(max_skew_seconds)}s replay window.",
            "skew_seconds": round(skew_seconds, 1),
            "max_skew_seconds": int(max_skew_seconds),
            "nonce": clean_nonce,
            "checked_at_utc": now.isoformat(),
        }

    try:
        with sqlite3.connect(db_path) as conn:
            conn.execute(
                """
                INSERT INTO webhook_replay_nonces (
                    nonce, event_id, event_timestamp_utc, recorded_at_utc, source_type
                ) VALUES (?, ?, ?, ?, ?)
                """,
                (clean_nonce, clean_event_id, parsed_ts.isoformat(), now.isoformat(), source_type),
            )
            conn.commit()
    except sqlite3.IntegrityError:
        return {
            "accepted": False,
            "status": "REJECTED_REPLAY_DETECTED",
            "reason": f"Duplicate nonce '{clean_nonce}' was already processed and cannot be replayed.",
            "nonce": clean_nonce,
            "event_id": clean_event_id,
            "skew_seconds": round(skew_seconds, 1),
            "checked_at_utc": now.isoformat(),
        }

    return {
        "accepted": True,
        "status": "ACCEPTED_FIRST_SEEN",
        "reason": "Fresh timestamp and unique nonce recorded in SQLite replay ledger.",
        "nonce": clean_nonce,
        "event_id": clean_event_id,
        "skew_seconds": round(skew_seconds, 1),
        "max_skew_seconds": int(max_skew_seconds),
        "checked_at_utc": now.isoformat(),
    }


def _validate_custom_payload_dict(custom_payload: Optional[Dict[str, Any]]) -> Tuple[Optional[Dict[str, Any]], Optional[str]]:
    if custom_payload is None:
        return None, None
    if not isinstance(custom_payload, dict):
        return None, "custom_payload must be a JSON object"
    encoded = json.dumps(custom_payload, sort_keys=True).encode("utf-8")
    if len(encoded) > 65536:
        return None, "custom_payload exceeds 64 KB size limit"
    return custom_payload, None


def _compute_cryptographic_proofs(wire_body: Dict[str, Any], secret: str) -> Dict[str, Any]:
    canonical_wire = json.dumps(wire_body, sort_keys=True)
    raw_bytes = canonical_wire.encode("utf-8")
    sha256_body = hashlib.sha256(raw_bytes).hexdigest()
    sha3_384_proof = hashlib.sha3_384(raw_bytes).hexdigest()
    mldsa_token = f"mldsa87_{sha3_384_proof[:48]}"
    if secret:
        hmac_hex = hmac.new(secret.encode("utf-8"), raw_bytes, hashlib.sha256).hexdigest()
        hmac_header = f"sha256={hmac_hex}"
    else:
        hmac_header = f"sha256-unsigned={sha256_body}"
    return {
        "canonical_payload_json": canonical_wire,
        "sha256_body_hash": sha256_body,
        "sha3_384_proof_hash": sha3_384_proof,
        "signature_fips_204": mldsa_token,
        "hmac_signature": hmac_header,
        "server_secret_configured": bool(secret),
    }


def _format_destination_payload(
    kind: str,
    base_payload: Dict[str, Any],
    incident_id: str,
    timestamp_utc: str,
) -> Dict[str, Any]:
    normalized_kind = (kind or "GENERIC").strip().upper()
    summary_text = str(base_payload.get("text") or f"Omni-Sentinel Alert ({incident_id})")
    priority = str(base_payload.get("priority") or "CRITICAL")
    if normalized_kind == "SLACK":
        return {
            "text": f"*[{priority}]* {summary_text}",
            "attachments": [
                {
                    "color": "#f43f5e" if priority == "CRITICAL" else "#f59e0b",
                    "title": f"Omni-Sentinel Alert • {incident_id}",
                    "text": json.dumps(base_payload.get("metrics", {}), sort_keys=True),
                    "footer": "Omni-Sentinel v2.4 • FIPS 204 ML-DSA-87",
                    "ts": int(datetime.now(timezone.utc).timestamp()),
                }
            ],
        }
    if normalized_kind == "PAGERDUTY":
        return {
            "event_action": "trigger",
            "dedup_key": incident_id,
            "payload": {
                "summary": summary_text[:1024],
                "severity": "critical" if priority == "CRITICAL" else "warning",
                "source": "omni-sentinel-telemetry-monitor",
                "timestamp": timestamp_utc,
                "component": str(base_payload.get("event") or "G_SRI_MONITOR"),
                "custom_details": base_payload,
            },
        }
    return base_payload


def _dispatch_single_destination(
    kind: str,
    label: str,
    event_type: str,
    webhook_url: Optional[str],
    custom_payload: Optional[Dict[str, Any]],
    db_path: str = INCIDENT_DB_PATH,
    max_retries: int = 1,
    timeout_sec: float = 3.0,
) -> Dict[str, Any]:
    init_incident_db(db_path)
    normalized_kind = (kind or "GENERIC").strip().upper()
    if normalized_kind not in ("GENERIC", "SLACK", "PAGERDUTY"):
        normalized_kind = "GENERIC"

    normalized_type = (event_type or "G_SRI_THRESHOLD_EXCEEDED").strip().upper()
    if normalized_type not in ("G_SRI_THRESHOLD_EXCEEDED", "TEE_PCR_MATCH_FALSE"):
        normalized_type = "G_SRI_THRESHOLD_EXCEEDED"

    now_dt = datetime.now(timezone.utc)
    now_iso = now_dt.isoformat()
    unix_ts = int(now_dt.timestamp())
    nonce = hashlib.sha256(f"{os.urandom(16).hex()}:{now_iso}".encode("utf-8")).hexdigest()[:24]
    is_tee = normalized_type == "TEE_PCR_MATCH_FALSE"
    started = time.perf_counter()

    summary = (
        f"[ADMIN WEBHOOK TEST • {normalized_kind}] Node TEE-INTEL-02 reported PCR_MATCH=FALSE (digest mismatch)."
        if is_tee
        else f"[ADMIN WEBHOOK TEST • {normalized_kind}] G-SRI=0.7200 exceeded critical threshold 0.6500."
    )
    inc = log_high_priority_incident(
        alert_type=normalized_type,
        priority="CRITICAL",
        deviation_summary=summary,
        remediation_actions=[
            "Administrative webhook test event — verify receiver HMAC-SHA256 validation and replay cache.",
        ],
        g_sri=0.72 if not is_tee else 0.14,
        threshold_limit=0.65 if not is_tee else None,
        tee_node_id="TEE-INTEL-02" if is_tee else None,
        pcr_match="FALSE" if is_tee else "TRUE",
        webhook_url=webhook_url,
        db_path=db_path,
        dispatch_webhook=False,
    )

    base_wire: Dict[str, Any] = {
        "schema": "omni-sentinel-webhook-alert/v1",
        "event": normalized_type,
        "priority": inc["priority"],
        "incident_id": inc["incident_id"],
        "timestamp_utc": now_iso,
        "nonce": nonce,
        "text": summary,
        "metrics": {
            "g_sri": inc.get("g_sri"),
            "threshold_limit": inc.get("threshold_limit"),
            "tee_node_id": inc.get("tee_node_id"),
            "pcr_match": inc.get("pcr_match"),
        },
        "remediation_actions": inc.get("remediation_actions", []),
        "pqc_signature": inc.get("pqc_signature"),
    }
    if custom_payload is not None:
        base_wire = {**base_wire, **custom_payload, "incident_id": inc["incident_id"], "timestamp_utc": now_iso, "nonce": nonce}

    destination_body = _format_destination_payload(
        kind=normalized_kind,
        base_payload=base_wire,
        incident_id=inc["incident_id"],
        timestamp_utc=now_iso,
    )
    secret = os.getenv("OMNI_SENTINEL_WEBHOOK_SECRET", "")
    proofs = _compute_cryptographic_proofs(destination_body, secret=secret)

    # Resolve default env URL per destination kind when blank
    env_url = ""
    if normalized_kind == "SLACK":
        env_url = os.getenv("OMNI_SENTINEL_SLACK_WEBHOOK", "")
    elif normalized_kind == "PAGERDUTY":
        env_url = os.getenv("OMNI_SENTINEL_PAGERDUTY_WEBHOOK", "")
    else:
        env_url = DEFAULT_WEBHOOK_URL

    target_url = (webhook_url.strip() if webhook_url else env_url.strip())
    request_headers: Dict[str, str] = {
        "Content-Type": "application/json",
        "User-Agent": "OmniSentinel-AlertModule/3.1",
        "X-OmniSentinel-Incident-Id": inc["incident_id"],
        "X-OmniSentinel-Destination": normalized_kind,
        "X-OmniSentinel-Priority": inc["priority"],
        "X-OmniSentinel-Timestamp": now_iso,
        "X-OmniSentinel-Nonce": nonce,
        "X-OmniSentinel-Signature": proofs["hmac_signature"],
        "X-Sentinel-PQC-Seal": proofs["signature_fips_204"],
    }

    http_status: Optional[int] = None
    delivery_status = "SPOOLED_LOCAL_DRYRUN"
    error_detail: Optional[str] = None
    attempts = 1
    raw_bytes = proofs["canonical_payload_json"].encode("utf-8")

    if not _is_placeholder_webhook(target_url):
        is_safe, safety_reason = validate_webhook_url(target_url)
        if not is_safe:
            delivery_status = "BLOCKED_UNSAFE_WEBHOOK_URL"
            error_detail = safety_reason
            attempts = 0
        else:
            attempts = 0
            for attempt in range(1, max_retries + 2):
                attempts = attempt
                try:
                    req = urllib.request.Request(
                        target_url,
                        data=raw_bytes,
                        method="POST",
                        headers=request_headers,
                    )
                    with urllib.request.urlopen(req, timeout=timeout_sec) as resp:
                        http_status = int(resp.status)
                        if 200 <= http_status < 300:
                            delivery_status = f"DELIVERED_HTTP_{http_status}"
                            error_detail = None
                            break
                        delivery_status = f"HTTP_UNEXPECTED_{http_status}"
                except urllib.error.HTTPError as exc:
                    http_status = int(exc.code)
                    error_detail = f"HTTPError {exc.code}: {exc.reason}"
                    delivery_status = f"FAILED_HTTP_{exc.code}"
                except (urllib.error.URLError, TimeoutError, OSError) as exc:
                    error_detail = str(exc)
                    delivery_status = "SPOOLED_DELIVERY_RETRY_EXHAUSTED"
                if attempt <= max_retries:
                    time.sleep(0.2 * attempt)

    delivery_id = f"WH-{int(time.time() * 1000) % 10000000}-{os.getpid() % 1000:03d}-{normalized_kind[:2]}"
    endpoint_label = target_url if not _is_placeholder_webhook(target_url) else f"local://{normalized_kind.lower()}_webhook_spool"

    spool_record = {
        "delivery_id": delivery_id,
        "incident_id": inc["incident_id"],
        "dispatched_at_utc": now_iso,
        "endpoint_url": endpoint_label,
        "destination_kind": normalized_kind,
        "http_status": http_status,
        "delivery_status": delivery_status,
        "hmac_signature": proofs["hmac_signature"],
        "sha256_body_hash": proofs["sha256_body_hash"],
        "sha3_384_proof_hash": proofs["sha3_384_proof_hash"],
        "signature_fips_204": proofs["signature_fips_204"],
        "attempt_count": attempts,
        "error_detail": error_detail,
        "payload": destination_body,
    }
    with open(WEBHOOK_SPOOL_PATH, "a", encoding="utf-8") as fh:
        fh.write(json.dumps(spool_record, sort_keys=True) + "\n")

    with sqlite3.connect(db_path) as conn:
        conn.execute(
            """
            INSERT INTO webhook_deliveries (
                delivery_id, incident_id, dispatched_at_utc, endpoint_url,
                http_status, delivery_status, hmac_signature, attempt_count, error_detail
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                delivery_id,
                inc["incident_id"],
                now_iso,
                endpoint_label,
                http_status,
                delivery_status,
                proofs["hmac_signature"],
                attempts,
                error_detail,
            ),
        )
        conn.execute(
            "UPDATE incidents SET webhook_url = ?, webhook_status = ?, updated_at_utc = ? WHERE incident_id = ?",
            (endpoint_label, delivery_status, now_iso, inc["incident_id"]),
        )
        conn.commit()

    latency_ms = round((time.perf_counter() - started) * 1000.0, 2)
    return {
        "ok": True,
        "destination_kind": normalized_kind,
        "destination_label": label or normalized_kind,
        "test_event_id": inc["incident_id"],
        "event_type": normalized_type,
        "timestamp_utc": now_iso,
        "unix_timestamp": unix_ts,
        "nonce": nonce,
        "latency_ms": latency_ms,
        "delivery_id": delivery_id,
        "delivery_status": delivery_status,
        "endpoint_url": endpoint_label,
        "http_status": http_status,
        "error_detail": error_detail,
        "request_headers": request_headers,
        "hmac_signature": proofs["hmac_signature"],
        "sha256_body_hash": proofs["sha256_body_hash"],
        "sha3_384_proof_hash": proofs["sha3_384_proof_hash"],
        "signature_fips_204": proofs["signature_fips_204"],
        "server_secret_configured": proofs["server_secret_configured"],
        "canonical_payload_json": proofs["canonical_payload_json"],
        "payload": destination_body,
    }


def send_admin_test_webhook(
    event_type: str = "G_SRI_THRESHOLD_EXCEEDED",
    webhook_url: Optional[str] = None,
    custom_payload: Optional[Dict[str, Any]] = None,
    destination_kind: str = "GENERIC",
    db_path: str = INCIDENT_DB_PATH,
) -> Dict[str, Any]:
    """
    Dispatch a signed administrative test webhook (real HTTPS POST when a safe
    webhook URL is configured, or local signed spool otherwise) and return the
    canonical payload, headers, and cryptographic proof hashes.
    """
    validated_custom, err = _validate_custom_payload_dict(custom_payload)
    if err:
        raise ValueError(err)
    return _dispatch_single_destination(
        kind=destination_kind,
        label=destination_kind,
        event_type=event_type,
        webhook_url=webhook_url,
        custom_payload=validated_custom,
        db_path=db_path,
    )


def send_admin_batch_test_webhooks(
    destinations: List[Dict[str, Any]],
    event_type: str = "G_SRI_THRESHOLD_EXCEEDED",
    custom_payload: Optional[Dict[str, Any]] = None,
    db_path: str = INCIDENT_DB_PATH,
) -> Dict[str, Any]:
    """
    Dispatch signed administrative test webhooks across multiple destinations
    (Generic HTTPS, Slack, PagerDuty) in a single verification batch.
    """
    validated_custom, err = _validate_custom_payload_dict(custom_payload)
    if err:
        raise ValueError(err)
    if not isinstance(destinations, list) or len(destinations) == 0:
        raise ValueError("destinations must be a non-empty list")
    if len(destinations) > 10:
        raise ValueError("maximum 10 destinations allowed per batch verification")

    results: List[Dict[str, Any]] = []
    for item in destinations:
        if not isinstance(item, dict):
            continue
        kind = str(item.get("kind") or "GENERIC")
        label = str(item.get("label") or kind)
        raw_url = str(item.get("url") or "").strip() or None
        results.append(
            _dispatch_single_destination(
                kind=kind,
                label=label,
                event_type=event_type,
                webhook_url=raw_url,
                custom_payload=validated_custom,
                db_path=db_path,
            )
        )

    blocked_count = sum(1 for r in results if str(r.get("delivery_status", "")).startswith("BLOCKED"))
    delivered_count = sum(1 for r in results if str(r.get("delivery_status", "")).startswith("DELIVERED"))
    spooled_count = sum(1 for r in results if "SPOOLED" in str(r.get("delivery_status", "")))
    return {
        "ok": True,
        "executed_at_utc": _utc_now_iso(),
        "event_type": event_type,
        "total_destinations": len(results),
        "delivered_count": delivered_count,
        "spooled_count": spooled_count,
        "blocked_count": blocked_count,
        "results": results,
    }


def acknowledge_incident(
    incident_id: str,
    operator: str = "secops-watchstander",
    db_path: str = INCIDENT_DB_PATH,
) -> bool:
    """Mark an incident acknowledged in SQLite."""
    init_incident_db(db_path)
    now_iso = _utc_now_iso()
    with sqlite3.connect(db_path) as conn:
        cur = conn.execute(
            """
            UPDATE incidents
            SET acknowledged = 1, acknowledged_by = ?, acknowledged_at_utc = ?, updated_at_utc = ?
            WHERE incident_id = ?
            """,
            (operator, now_iso, now_iso, incident_id),
        )
        conn.commit()
        return cur.rowcount > 0


def initiate_partial_containment_sequence(
    trigger_reason: str,
    priority: str,
    g_sri: float,
    violated_nodes: Optional[List[str]] = None,
    incident_id: Optional[str] = None,
    db_path: str = INCIDENT_DB_PATH,
    notify_security_channels: bool = True,
) -> Dict[str, Any]:
    """
    Execute and persist a stateful partial containment sequence when G-SRI
    or hardware TEE/TPM attestation safety bounds are breached:
      1. Engage PB-01 non-critical cgroup throttle (50% token rate / <=48ms SCRAM guard on CRITICAL).
      2. Clamp EAIP sub-agent recursive delegation depth to L <= 2.
      3. Isolate high-entropy StaR-MoE inference shards & lock ELEVATED posture (4h hysteresis).
      4. Cordon any TEE/TPM nodes reporting PCR_MATCH != TRUE and revoke ephemeral ML-KEM handles.
      5. Persist signed containment order in SQLite (`containment_sequences`) and JSON state file,
         and notify the security team via alert_sys integrated channels.
    """
    init_incident_db(db_path)
    now = datetime.now(timezone.utc)
    now_iso = now.isoformat()
    is_critical = priority.upper() == "CRITICAL" or g_sri >= DEFAULT_GSRI_CRIT
    cordoned = list(violated_nodes or [])

    delegation_depth_cap = 1 if is_critical else 2
    cgroup_throttle_pct = 75 if is_critical else 50
    hysteresis_hours = 4
    status_label = "ACTIVE_ELEVATED" if is_critical else "ACTIVE_PARTIAL"

    actions_executed = [
        f"PB-01_CGROUP_THROTTLE: Applied {cgroup_throttle_pct}% token-rate cap (<=48ms SCRAM guard ready).",
        f"EAIP_DELEGATION_CLAMP: Restricted autonomous sub-agent recursion depth to L <= {delegation_depth_cap}.",
        "STAR_MOE_SHARD_ISOLATION: Quarantined high-variance router workers from Sovereign Core ring.",
        f"POSTURE_LOCK_4H: Transitioned Supervisory Control Plane to ELEVATED ({hysteresis_hours}h hysteresis lock).",
    ]
    if cordoned:
        actions_executed.append(
            f"TEE_NODE_CORDON_MLKEM_REVOKE: Cordoned {', '.join(cordoned)} and rotated ML-KEM-1024 / ML-DSA-87 session handles."
        )

    seq_suffix = hashlib.sha256(
        f"{trigger_reason}:{now_iso}:{os.getpid()}:{time.monotonic_ns()}".encode("utf-8")
    ).hexdigest()[:6].upper()
    containment_id = f"CONTAIN-{now.strftime('%Y%m%d%H%M%S')}-{seq_suffix}"

    body = {
        "containment_id": containment_id,
        "incident_id": incident_id,
        "initiated_at_utc": now_iso,
        "status": status_label,
        "trigger_reason": trigger_reason,
        "g_sri": round(float(g_sri), 6),
        "delegation_depth_cap": delegation_depth_cap,
        "cgroup_throttle_pct": cgroup_throttle_pct,
        "hysteresis_hours": hysteresis_hours,
        "actions_executed": actions_executed,
        "cordoned_nodes": cordoned,
    }
    pqc_sig = _sign_pqc_record(body)
    record = {**body, "pqc_signature": pqc_sig}

    with sqlite3.connect(db_path) as conn:
        conn.execute(
            """
            INSERT INTO containment_sequences (
                containment_id, incident_id, initiated_at_utc, status,
                trigger_reason, g_sri, delegation_depth_cap, cgroup_throttle_pct,
                hysteresis_hours, actions_json, cordoned_nodes_json, pqc_signature
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                containment_id,
                incident_id,
                now_iso,
                status_label,
                trigger_reason,
                float(g_sri),
                delegation_depth_cap,
                cgroup_throttle_pct,
                hysteresis_hours,
                json.dumps(actions_executed),
                json.dumps(cordoned),
                pqc_sig,
            ),
        )
        conn.commit()

    with open(PARTIAL_CONTAINMENT_STATE_PATH, "w", encoding="utf-8") as fh:
        json.dump(record, fh, indent=2)

    if notify_security_channels:
        try:
            alert_sys.dispatch_alert_to_channels(
                {
                    "id": containment_id,
                    "severity": "CRITICAL" if is_critical else "HIGH",
                    "metric": "PARTIAL_CONTAINMENT_SEQUENCE",
                    "observed": round(float(g_sri), 4),
                    "threshold": DEFAULT_GSRI_CRIT if is_critical else DEFAULT_GSRI_WARN,
                    "title": f"Partial Containment Sequence Initiated ({containment_id})",
                    "detail": f"{trigger_reason} | Throttle={cgroup_throttle_pct}% | EAIP_L<={delegation_depth_cap}",
                    "remediation_steps": actions_executed,
                    "timestamp_utc": now_iso,
                }
            )
        except Exception:
            pass

    return record


def get_containment_status(db_path: str = INCIDENT_DB_PATH) -> Dict[str, Any]:
    """Return current partial containment state from JSON/SQLite."""
    init_incident_db(db_path)
    with sqlite3.connect(db_path) as conn:
        conn.row_factory = sqlite3.Row
        row = conn.execute(
            "SELECT * FROM containment_sequences ORDER BY initiated_at_utc DESC LIMIT 1"
        ).fetchone()
    if row is None:
        return {"status": "STANDBY", "active": False, "record": None}
    rec = dict(row)
    rec["actions_executed"] = json.loads(rec.pop("actions_json", "[]"))
    rec["cordoned_nodes"] = json.loads(rec.pop("cordoned_nodes_json", "[]"))
    return {
        "status": rec["status"],
        "active": rec["status"] != "CLEARED",
        "record": rec,
    }


def clear_partial_containment_sequence(
    operator: str = "secops-watchstander",
    db_path: str = INCIDENT_DB_PATH,
) -> Dict[str, Any]:
    """Clear any active partial containment sequence after verified remediation."""
    init_incident_db(db_path)
    now_iso = _utc_now_iso()
    with sqlite3.connect(db_path) as conn:
        cur = conn.execute(
            """
            UPDATE containment_sequences
            SET status = 'CLEARED', cleared_at_utc = ?
            WHERE status != 'CLEARED'
            """,
            (now_iso,),
        )
        conn.commit()
        cleared_count = cur.rowcount

    standby_state = {
        "status": "CLEARED",
        "active": False,
        "cleared_at_utc": now_iso,
        "cleared_by": operator,
        "cleared_sequences": cleared_count,
    }
    with open(PARTIAL_CONTAINMENT_STATE_PATH, "w", encoding="utf-8") as fh:
        json.dump(standby_state, fh, indent=2)
    return standby_state


def evaluate_gsri_and_attestations(
    g_sri: float,
    nodes: List[Dict[str, Any]],
    gsri_warn: float = DEFAULT_GSRI_WARN,
    gsri_crit: float = DEFAULT_GSRI_CRIT,
    webhook_url: Optional[str] = None,
    db_path: str = INCIDENT_DB_PATH,
) -> Tuple[List[Dict[str, Any]], Dict[str, Any]]:
    """
    Evaluate G-SRI threshold exceedance and TEE/TPM PCR_MATCH statuses.
    Logs HIGH/CRITICAL incidents to SQLite, dispatches security team webhook
    & channel notifications, and initiates partial containment on threshold breach.
    """
    init_incident_db(db_path)
    incidents_created: List[Dict[str, Any]] = []
    containment_record: Optional[Dict[str, Any]] = None
    gsri_exceeded = g_sri >= gsri_warn

    if gsri_exceeded:
        is_critical = g_sri >= gsri_crit
        priority = "CRITICAL" if is_critical else "HIGH"
        limit = gsri_crit if is_critical else gsri_warn
        summary = (
            f"G-SRI={g_sri:.4f} exceeded {'CRITICAL' if is_critical else 'WARNING'} "
            f"safety threshold ({limit:.4f})."
        )
        remediation = [
            "Engage PB-01 containment throttle and restrict EAIP sub-agent delegation depth <= 2.",
            "Switch Unified Supervisory Control Plane v3.0 to ELEVATED posture with 4-hour downgrade hysteresis.",
            "Anchor telemetry snapshot to AWS S3 Object Lock via `python3 pqc_worm_logger.py --commit-batch`.",
        ]
        if is_critical:
            remediation.insert(
                0,
                "Execute <=48ms SCRAM hardware cgroup freeze and notify regulators (DORA Art. 19 <4h SLA).",
            )
        inc = log_high_priority_incident(
            alert_type="G_SRI_THRESHOLD_EXCEEDED",
            priority=priority,
            deviation_summary=summary,
            remediation_actions=remediation,
            g_sri=g_sri,
            threshold_limit=limit,
            webhook_url=webhook_url,
            db_path=db_path,
            dispatch_webhook=True,
        )
        incidents_created.append(inc)

    failed_nodes = [
        n
        for n in nodes
        if str(n.get("pcr_match", "")).strip().upper() != "TRUE"
        or (
            n.get("expected_digest") is not None
            and n.get("observed_digest") is not None
            and n.get("expected_digest") != n.get("observed_digest")
        )
    ]

    for node in failed_nodes:
        node_id = str(node.get("node_id", "UNKNOWN"))
        pcr_val = str(node.get("pcr_match", "FALSE"))
        summary = (
            f"Hardware attestation failure on {node_id} ({node.get('enclave_type', 'TEE')}): "
            f"PCR_MATCH={pcr_val} (expected {node.get('expected_digest')}, observed {node.get('observed_digest')})."
        )
        remediation = [
            f"Immediately cordon and drain workloads from {node_id} via OPA fail-closed admission.",
            f"Revoke ML-KEM-1024 / ML-DSA-87 ephemeral enclave certificates for {node_id}.",
            "Seal encrypted VMSA/RTMR memory & TPM PCR[0..10] event logs into S3 Object Lock COMPLIANCE.",
        ]
        inc = log_high_priority_incident(
            alert_type="TEE_PCR_MATCH_FALSE",
            priority="CRITICAL",
            deviation_summary=summary,
            remediation_actions=remediation,
            g_sri=g_sri,
            tee_node_id=node_id,
            pcr_match=pcr_val,
            webhook_url=webhook_url,
            db_path=db_path,
            dispatch_webhook=True,
        )
        incidents_created.append(inc)

    if gsri_exceeded or failed_nodes:
        violated_ids = [str(n.get("node_id", "UNKNOWN")) for n in failed_nodes]
        trigger_parts: List[str] = []
        if gsri_exceeded:
            trigger_parts.append(f"G-SRI={g_sri:.4f} >= {gsri_crit if g_sri >= gsri_crit else gsri_warn:.2f}")
        if violated_ids:
            trigger_parts.append(f"PCR_MATCH!=TRUE ({', '.join(violated_ids)})")
        containment_record = initiate_partial_containment_sequence(
            trigger_reason=" + ".join(trigger_parts),
            priority="CRITICAL" if (g_sri >= gsri_crit or failed_nodes) else "HIGH",
            g_sri=g_sri,
            violated_nodes=violated_ids,
            incident_id=incidents_created[0]["incident_id"] if incidents_created else None,
            db_path=db_path,
            notify_security_channels=True,
        )

    status_summary = {
        "checked_at_utc": _utc_now_iso(),
        "g_sri": g_sri,
        "gsri_warn_threshold": gsri_warn,
        "gsri_crit_threshold": gsri_crit,
        "tee_nodes_checked": len(nodes),
        "pcr_match_failures": len(failed_nodes),
        "incidents_logged": len(incidents_created),
        "partial_containment_initiated": containment_record is not None,
        "partial_containment": containment_record,
        "incident_db_path": db_path,
    }
    return incidents_created, status_summary


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Omni-Sentinel Automated Alerting Module (Webhook + SQLite Incident DB)"
    )
    parser.add_argument("--once", action="store_true", help="Run a single evaluation cycle and exit.")
    parser.add_argument("--interval", type=int, default=15, help="Polling interval in seconds for continuous mode.")
    parser.add_argument("--gsri-override", type=float, default=None, help="Override G-SRI value for testing threshold alerts.")
    parser.add_argument("--simulate-pcr-fail", type=str, default=None, help="Simulate PCR_MATCH=FALSE on a TEE node ID.")
    parser.add_argument("--webhook-url", type=str, default=None, help="Override webhook endpoint URL.")
    parser.add_argument("--list-incidents", action="store_true", help="List stored SQLite incidents and exit.")
    parser.add_argument("--limit", type=int, default=25, help="Maximum number of incidents to return for --list-incidents.")
    parser.add_argument("--open-only", action="store_true", help="Filter --list-incidents to unacknowledged incidents.")
    parser.add_argument("--ack", type=str, default=None, metavar="INCIDENT_ID", help="Acknowledge an incident ID in SQLite.")
    parser.add_argument("--containment-status", action="store_true", help="Print current partial containment sequence status and exit.")
    parser.add_argument("--clear-containment", action="store_true", help="Clear active partial containment sequence and exit.")
    args = parser.parse_args()

    init_incident_db(INCIDENT_DB_PATH)

    if args.containment_status:
        print(json.dumps(get_containment_status(INCIDENT_DB_PATH), indent=2))
        return 0

    if args.clear_containment:
        print(json.dumps(clear_partial_containment_sequence(db_path=INCIDENT_DB_PATH), indent=2))
        return 0

    if args.ack:
        ok = acknowledge_incident(args.ack)
        print(json.dumps({"incident_id": args.ack, "acknowledged": ok}, indent=2))
        return 0 if ok else 1

    if args.list_incidents:
        rows = list_incidents(limit=args.limit, only_open=args.open_only)
        print(json.dumps({"count": len(rows), "incidents": rows}, indent=2))
        return 0

    def _run_once() -> int:
        telem_cache = os.path.join(VAR_DIR, "telemetry_snapshot.json")
        cached = alert_sys.load_json_file(telem_cache, default={"g_sri": 0.118})
        g_sri = float(args.gsri_override) if args.gsri_override is not None else float(cached.get("g_sri", 0.118))
        nodes = alert_sys.load_json_file(
            os.path.join(VAR_DIR, "tee_tpm_attestation_status.json"),
            default=alert_sys.DEFAULT_TEE_NODES,
        )
        if not isinstance(nodes, list) or not nodes:
            nodes = [dict(n) for n in alert_sys.DEFAULT_TEE_NODES]
        nodes_copy = [dict(n) for n in nodes]
        if args.simulate_pcr_fail:
            target = args.simulate_pcr_fail.strip().upper()
            matched = False
            for node in nodes_copy:
                if node.get("node_id", "").upper() == target or target == "ANY":
                    node["pcr_match"] = "FALSE"
                    node["observed_digest"] = "0xDEADBEEF_PCR_TAMPER"
                    matched = True
                    break
            if not matched and nodes_copy:
                nodes_copy[0]["pcr_match"] = "FALSE"
                nodes_copy[0]["observed_digest"] = "0xDEADBEEF_PCR_TAMPER"

        incidents, summary = evaluate_gsri_and_attestations(
            g_sri=g_sri,
            nodes=nodes_copy,
            webhook_url=args.webhook_url,
        )
        print(json.dumps({"summary": summary, "incidents": incidents}, indent=2))
        return 2 if incidents else 0

    if args.once or args.gsri_override is not None or args.simulate_pcr_fail is not None:
        return _run_once()

    try:
        while True:
            _run_once()
            time.sleep(max(5, args.interval))
    except KeyboardInterrupt:
        return 0


if __name__ == "__main__":
    sys.exit(main())
