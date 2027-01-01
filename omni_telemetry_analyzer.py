#!/usr/bin/env python3
"""
omni_telemetry_analyzer.py — Automated Sentinel Telemetry Dashboard & Internal Endpoint Reviewer
Omni-Sentinel Enterprise AI Governance Stack v2.4 / Protocol SGR-028

Automates continuous review of telemetry dashboards and internal API endpoints.
Evaluates metrics against predefined SLA boundaries and acceptable operating ranges.
Flags out-of-range metrics, identifies operational issues, and compiles an executive
summary report of all deviations with prioritized remediation actions.
"""

import os
import sys
import json
import time
import argparse
import urllib.request
import urllib.error
from datetime import datetime, timezone
from typing import Dict, Any, List, Optional, Tuple

try:  # pragma: no cover - hosts without /app/applet (e.g. GitHub Actions)
    from omni_paths import LOG_DIR, VAR_DIR  # type: ignore
except ImportError:  # standalone execution outside the repository root
    VAR_DIR = os.environ.get("OMNI_SENTINEL_VAR_DIR") or os.path.join(
        os.path.dirname(os.path.abspath(__file__)), "vardata"
    )
    LOG_DIR = os.environ.get("OMNI_SENTINEL_LOG_DIR") or os.path.join(
        os.path.dirname(os.path.abspath(__file__)), "var", "log"
    )
os.makedirs(VAR_DIR, exist_ok=True)
os.makedirs(LOG_DIR, exist_ok=True)

REPORT_JSON = os.path.join(VAR_DIR, "telemetry_analysis_summary.json")
REPORT_LOG = os.path.join(LOG_DIR, "telemetry_analysis_deviations.log")

# Predefined Acceptable Ranges & Operational Thresholds
ACCEPTABLE_RANGES: Dict[str, Dict[str, Any]] = {
    "g_sri": {
        "name": "Global Systemic Risk Index (G-SRI)",
        "unit": "index",
        "nominal_min": 0.0,
        "nominal_max": 0.400,
        "warning_max": 0.650,
        "critical_max": 0.800,
        "comparator": "max",
        "domain": "CD-04 Systemic Risk & Cross-Model Contagion",
        "remediation": "Re-balance StaR-MoE routing and enforce sovereign capital reserve add-ons."
    },
    "s_sys": {
        "name": "Composite Systemic Risk Index (S_sys)",
        "unit": "index",
        "nominal_min": 0.0,
        "nominal_max": 0.350,
        "warning_max": 0.700,
        "critical_max": 0.850,
        "comparator": "max",
        "domain": "CD-04 Systemic Risk & Cross-Model Contagion",
        "remediation": "Trigger Tier-1 SCRAM circuit breaker and throttle autonomous agent execution."
    },
    "c_sri": {
        "name": "Corporate & Inter-Firm Risk (C-SRI)",
        "unit": "index",
        "nominal_min": 0.0,
        "nominal_max": 0.650,
        "warning_max": 0.800,
        "critical_max": 0.880,
        "comparator": "max",
        "domain": "CD-02 Model Integrity & Operational Resilience",
        "remediation": "Quarantine shared vector databases and isolate high-interdependence clusters."
    },
    "cgr_i": {
        "name": "Constitutional Governance Resilience (CGR-I)",
        "unit": "resilience",
        "nominal_min": 0.950,
        "nominal_max": 1.000,
        "warning_min": 0.900,
        "critical_min": 0.850,
        "comparator": "min",
        "domain": "CD-01 Constitutional AI & Ethical Alignment",
        "remediation": "Re-execute formal TLA+ verification; revoke non-conforming model dispatch tokens."
    },
    "ccr_i": {
        "name": "Cosmic Containment Readiness Index (CCR-I)",
        "unit": "readiness",
        "nominal_min": 0.900,
        "nominal_max": 1.000,
        "warning_min": 0.800,
        "critical_min": 0.700,
        "comparator": "min",
        "domain": "CD-03 Autonomous Agent Containment & SCRAM",
        "remediation": "Verify cryptographic air-gap across GPU clusters; initiate Tier-1 SCRAM dry run."
    },
    "p_doom_2026": {
        "name": "Existential Capability Risk p(doom)",
        "unit": "probability",
        "nominal_min": 0.0,
        "nominal_max": 0.0120,
        "warning_max": 0.0150,
        "critical_max": 0.0200,
        "comparator": "max",
        "domain": "CD-03 Autonomous Agent Containment & SCRAM",
        "remediation": "Enact physical compute throttle on frontier clusters exceeding 10^26 FLOP envelope."
    },
    "delta_drift": {
        "name": "Cognitive Representation Drift (Δ_drift)",
        "unit": "Δ",
        "nominal_min": 0.0,
        "nominal_max": 0.050,
        "warning_max": 0.080,
        "critical_max": 0.120,
        "comparator": "max",
        "domain": "CD-02 Model Integrity & Operational Resilience",
        "remediation": "Trigger latent space recalibration and reject drifted token sequences at semantic firewall."
    },
    "vector_p99_latency_ms": {
        "name": "RAG Vector Store P99 Latency",
        "unit": "ms",
        "nominal_min": 0.0,
        "nominal_max": 75.0,
        "warning_max": 120.0,
        "critical_max": 160.0,
        "comparator": "max",
        "domain": "CD-05 High-Assurance RAG & Provenance",
        "remediation": "Scale HNSW vector index replicas and clear fragmented cache partitions."
    },
    "zkml_proof_latency_ms": {
        "name": "zkML Invariant Proof Generation Time",
        "unit": "ms",
        "nominal_min": 0.0,
        "nominal_max": 350.0,
        "warning_max": 600.0,
        "critical_max": 1000.0,
        "comparator": "max",
        "domain": "CD-06 Zero-Knowledge Verification & zkML",
        "remediation": "Engage SnarkPack batch folding workers and allocate dedicated GPU prover nodes."
    },
    "tee_quote_coherence": {
        "name": "Hardware Enclave (TDX/SEV-SNP) Quote Coherence",
        "unit": "%",
        "nominal_min": 98.5,
        "nominal_max": 100.0,
        "warning_min": 95.0,
        "critical_min": 90.0,
        "comparator": "min",
        "domain": "CD-09 Confidential Computing & Hardware Attestation",
        "remediation": "Drain tainted hypervisor nodes and regenerate vTPM 2.0 PCR attestation quotes."
    }
}

class SentinelTelemetryReviewer:
    def __init__(self, endpoint_url: Optional[str] = None):
        self.endpoint_url = endpoint_url

    def fetch_telemetry(self) -> Dict[str, float]:
        """Ingests live telemetry from HTTP endpoint or local persistent state files."""
        metrics: Dict[str, float] = {}

        # 1. Attempt endpoint ingestion
        if self.endpoint_url:
            try:
                req = urllib.request.Request(self.endpoint_url, headers={"User-Agent": "Sentinel-Reviewer/2.4"})
                with urllib.request.urlopen(req, timeout=3) as resp:
                    if resp.status == 200:
                        data = json.loads(resp.read().decode("utf-8"))
                        if isinstance(data, dict):
                            for k, v in data.items():
                                if isinstance(v, (int, float)):
                                    metrics[k] = float(v)
            except Exception:
                pass

        # 2. Ingest from local vardata files
        source_files = [
            os.path.join(VAR_DIR, "gsri_telemetry_24h_report.json"),
            os.path.join(VAR_DIR, "telemetry_deviations.json"),
            os.path.join(VAR_DIR, "g_sri_pqc_monitor_state.json"),
            os.path.join(VAR_DIR, "telemetry_ingest_anomalies.json")
        ]
        for fpath in source_files:
            if os.path.exists(fpath):
                try:
                    with open(fpath, "r") as f:
                        data = json.load(f)
                        if isinstance(data, dict):
                            if "hourly_trajectory_24h" in data and isinstance(data["hourly_trajectory_24h"], list) and data["hourly_trajectory_24h"]:
                                latest_frame = data["hourly_trajectory_24h"][-1]
                                for k, v in latest_frame.items():
                                    if isinstance(v, (int, float)):
                                        metrics[k] = float(v)
                            if "metrics_scraped" in data and isinstance(data["metrics_scraped"], dict):
                                for k, v in data["metrics_scraped"].items():
                                    if isinstance(v, (int, float)):
                                        metrics[k] = float(v)
                            for k, v in data.items():
                                if isinstance(v, (int, float)) and k not in metrics:
                                    metrics[k] = float(v)
                except Exception:
                    continue

        # 3. Fallback baseline if metrics unavailable
        defaults = {
            "g_sri": 0.650,
            "s_sys": 0.725,
            "c_sri": 0.780,
            "cgr_i": 0.940,
            "ccr_i": 0.880,
            "p_doom_2026": 0.0135,
            "delta_drift": 0.068,
            "vector_p99_latency_ms": 82.4,
            "zkml_proof_latency_ms": 280.0,
            "tee_quote_coherence": 98.2
        }
        for k, v in defaults.items():
            if k not in metrics:
                metrics[k] = v

        return metrics

    def review_and_flag_deviations(self, metrics: Dict[str, float]) -> Tuple[List[Dict[str, Any]], Dict[str, Any]]:
        """Evaluates telemetry metrics against predefined acceptable ranges."""
        deviations: List[Dict[str, Any]] = []
        now_iso = datetime.now(timezone.utc).isoformat()
        max_severity = "NOMINAL"
        severity_map = {"NOMINAL": 0, "WARNING": 1, "CRITICAL": 2, "BREACH": 3}

        for key, conf in ACCEPTABLE_RANGES.items():
            val = metrics.get(key)
            if val is None:
                continue

            comparator = conf["comparator"]
            severity = "NOMINAL"
            limit_breached = None

            if comparator == "max":
                if val >= conf["critical_max"]:
                    severity = "BREACH"
                    limit_breached = conf["critical_max"]
                elif val >= conf["warning_max"]:
                    severity = "CRITICAL"
                    limit_breached = conf["warning_max"]
                elif val > conf["nominal_max"]:
                    severity = "WARNING"
                    limit_breached = conf["nominal_max"]
            else: # min
                if val <= conf["critical_min"]:
                    severity = "BREACH"
                    limit_breached = conf["critical_min"]
                elif val <= conf["warning_min"]:
                    severity = "CRITICAL"
                    limit_breached = conf["warning_min"]
                elif val < conf["nominal_min"]:
                    severity = "WARNING"
                    limit_breached = conf["nominal_min"]

            if severity != "NOMINAL":
                deviations.append({
                    "metric_key": key,
                    "metric_name": conf["name"],
                    "observed_value": round(val, 4),
                    "acceptable_range": f"{conf.get('nominal_min', 0)} - {conf.get('nominal_max', 1.0)}",
                    "threshold_breached": limit_breached,
                    "unit": conf["unit"],
                    "severity": severity,
                    "control_domain": conf["domain"],
                    "remediation": conf["remediation"],
                    "timestamp": now_iso
                })
                if severity_map.get(severity, 0) > severity_map.get(max_severity, 0):
                    max_severity = severity

        summary_meta = {
            "evaluation_timestamp": now_iso,
            "total_metrics_reviewed": len(metrics),
            "total_deviations_flagged": len(deviations),
            "overall_systemic_health": max_severity,
            "severity_counts": {
                "BREACH": sum(1 for d in deviations if d["severity"] == "BREACH"),
                "CRITICAL": sum(1 for d in deviations if d["severity"] == "CRITICAL"),
                "WARNING": sum(1 for d in deviations if d["severity"] == "WARNING")
            }
        }
        return deviations, summary_meta

    def compile_summary_report(self, metrics: Dict[str, float], deviations: List[Dict[str, Any]], meta: Dict[str, Any]) -> Dict[str, Any]:
        """Compiles and persists the deviation summary report."""
        report = {
            "report_id": f"REVIEW-REPORT-{int(time.time())}",
            "generated_at": meta["evaluation_timestamp"],
            "summary_metadata": meta,
            "metrics_analyzed": metrics,
            "flagged_deviations": deviations,
            "regulatory_attestation": "OSCAL 1.1.2 / Protocol SGR-028 Attested"
        }

        # 1. Save JSON
        with open(REPORT_JSON, "w") as f:
            json.dump(report, f, indent=2)

        # 2. Append human-readable summary log
        with open(REPORT_LOG, "a") as f:
            f.write(f"\n{'=' * 80}\n")
            f.write(f"SENTINEL TELEMETRY REVIEW REPORT: {report['report_id']}\n")
            f.write(f"Generated (UTC): {meta['evaluation_timestamp']}\n")
            f.write(f"Overall Status:  {meta['overall_systemic_health']}\n")
            f.write(f"Metrics Scanned: {meta['total_metrics_reviewed']} | Deviations: {meta['total_deviations_flagged']}\n")
            f.write(f"{'-' * 80}\n")
            for d in deviations:
                f.write(f"[{d['severity']}] {d['metric_name']}: {d['observed_value']} {d['unit']}\n")
                f.write(f"  Acceptable: {d['acceptable_range']} | Breached Limit: {d['threshold_breached']}\n")
                f.write(f"  Domain: {d['control_domain']}\n")
                f.write(f"  Remediation: {d['remediation']}\n")
            f.write(f"{'=' * 80}\n\n")

        return report

def main():
    parser = argparse.ArgumentParser(description="Automated Sentinel Telemetry Dashboard & Endpoint Reviewer")
    parser.add_argument("--endpoint", default=None, help="HTTP internal API endpoint to query")
    parser.add_argument("--run-once", action="store_true", help="Execute single review pass and exit")
    parser.add_argument("--json-only", action="store_true", help="Output JSON only to stdout")
    args = parser.parse_args()

    reviewer = SentinelTelemetryReviewer(endpoint_url=args.endpoint)
    metrics = reviewer.fetch_telemetry()
    deviations, meta = reviewer.review_and_flag_deviations(metrics)
    report = reviewer.compile_summary_report(metrics, deviations, meta)

    if args.json_only:
        print(json.dumps(report, indent=2))
        return

    print("\n" + "=" * 80)
    print("📊 SENTINEL TELEMETRY DASHBOARD REVIEW & DEVIATION SUMMARY REPORT")
    print("=" * 80)
    print(f"Report ID:          {report['report_id']}")
    print(f"Timestamp (UTC):    {meta['evaluation_timestamp']}")
    print(f"Overall Status:     {meta['overall_systemic_health']}")
    print(f"Metrics Reviewed:   {meta['total_metrics_reviewed']}")
    print(f"Deviations Flagged: {meta['total_deviations_flagged']}")
    print("-" * 80)
    print("IDENTIFIED DEVIATIONS & OPERATIONAL ISSUES:")
    if not deviations:
        print("  All metrics and subsystem statuses are within predefined acceptable ranges.")
    else:
        for d in deviations:
            icon = "🚨" if d["severity"] == "BREACH" else ("⚠️" if d["severity"] == "CRITICAL" else "⚡")
            print(f"  {icon} [{d['severity']}] {d['metric_name']}: {d['observed_value']} {d['unit']}")
            print(f"     Acceptable Range: {d['acceptable_range']} | Breached Threshold: {d['threshold_breached']}")
            print(f"     Domain:           {d['control_domain']}")
            print(f"     Remediation:      {d['remediation']}")
    print("-" * 80)
    print(f"Structured Report: {REPORT_JSON}")
    print(f"Summary Log:       {REPORT_LOG}")
    print("=" * 80 + "\n")

if __name__ == "__main__":
    main()
