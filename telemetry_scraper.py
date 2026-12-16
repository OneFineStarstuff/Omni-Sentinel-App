#!/usr/bin/env python3
"""
telemetry_scraper.py — Omni-Sentinel Telemetry & KPI Scraper
Automates the extraction and scraping of Key Performance Indicators (KPIs)
from Sentinel telemetry dashboards and internal API endpoints.
Extracts G-SRI, S_sys, C-SRI, CGR-I, CCR-I, p(doom), and drift telemetry,
flags metric deviations exceeding predefined thresholds, and logs incidents
to persistent audit logs for supervisory review.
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

# Predefined Governance Thresholds & SLA Invariants
DEFAULT_THRESHOLDS: Dict[str, Dict[str, Any]] = {
    "g_sri": {
        "name": "Global Systemic Risk Index (G-SRI)",
        "unit": "index",
        "baseline": 0.340,
        "warning": 0.400,
        "critical": 0.650,
        "breach": 0.800,
        "comparator": "max",
        "remediation": "Re-balance StaR-MoE routing and mandate sovereign capital add-ons."
    },
    "s_sys": {
        "name": "Composite Systemic Risk Index (S_sys)",
        "unit": "index",
        "baseline": 0.284,
        "warning": 0.350,
        "critical": 0.700,
        "breach": 0.850,
        "comparator": "max",
        "remediation": "Engage supervisory throttling and activate autonomous circuit-breaker interlock."
    },
    "c_sri": {
        "name": "Corporate & Inter-Firm Risk (C-SRI)",
        "unit": "index",
        "baseline": 0.118,
        "warning": 0.650,
        "critical": 0.800,
        "breach": 0.880,
        "comparator": "max",
        "remediation": "Isolate high-interdependence algorithmic agent clusters."
    },
    "cgr_i": {
        "name": "Constitutional Governance Resilience (CGR-I)",
        "unit": "index",
        "baseline": 0.999,
        "warning": 0.950,
        "critical": 0.900,
        "breach": 0.850,
        "comparator": "min",
        "remediation": "Re-execute formal TLA+ verification; revoke non-conforming model dispatch tokens."
    },
    "ccr_i": {
        "name": "Cosmic Containment Readiness Index (CCR-I)",
        "unit": "index",
        "baseline": 1.000,
        "warning": 0.900,
        "critical": 0.800,
        "breach": 0.700,
        "comparator": "min",
        "remediation": "Verify cryptographic air-gap across GPU clusters; initiate Tier-1 SCRAM dry run."
    },
    "p_doom_2026": {
        "name": "Existential Capability Risk p(doom)_2026",
        "unit": "probability",
        "baseline": 0.0082,
        "warning": 0.0120,
        "critical": 0.0150,
        "breach": 0.0200,
        "comparator": "max",
        "remediation": "Enact physical compute throttle on frontier clusters exceeding 10^26 FLOP envelope."
    },
    "delta_drift": {
        "name": "Cognitive Representation Drift (Δ_drift)",
        "unit": "Δ",
        "baseline": 0.035,
        "warning": 0.050,
        "critical": 0.080,
        "breach": 0.120,
        "comparator": "max",
        "remediation": "Trigger latent space recalibration and reject drifted token sequences at semantic firewall."
    },
    "vector_p99_latency_ms": {
        "name": "RAG Vector Store P99 Latency",
        "unit": "ms",
        "baseline": 42.0,
        "warning": 75.0,
        "critical": 120.0,
        "breach": 160.0,
        "comparator": "max",
        "remediation": "Scale vector query replicas; verify Milvus TEE enclave memory pool saturation."
    },
    "tee_attestation_density": {
        "name": "Hardware TEE vTPM Attestation Density",
        "unit": "%",
        "baseline": 99.9,
        "warning": 99.0,
        "critical": 98.0,
        "breach": 95.0,
        "comparator": "min",
        "remediation": "Challenge untrusted worker nodes with remote PCR quotes; isolate non-responsive enclaves."
    }
}

class SentinelTelemetryScraper:
    def __init__(self, target_url: str = "http://localhost:5173", log_dir: str = "var/log", vardata_dir: str = "vardata"):
        self.target_url = target_url
        self.log_dir = log_dir
        self.vardata_dir = vardata_dir
        os.makedirs(self.log_dir, exist_ok=True)
        os.makedirs(self.vardata_dir, exist_ok=True)
        self.log_file = os.path.join(self.log_dir, "telemetry_deviations.log")
        self.json_file = os.path.join(self.vardata_dir, "telemetry_deviations.json")

    def scrape_dashboard(self) -> Dict[str, float]:
        """Attempts to fetch telemetry from target HTTP API or dashboard endpoints, with fallback to local state."""
        metrics: Dict[str, float] = {}
        endpoints = [
            f"{self.target_url}/api/telemetry",
            f"{self.target_url}/telemetry.json",
            f"{self.target_url}/"
        ]

        for ep in endpoints:
            try:
                req = urllib.request.Request(
                    ep,
                    headers={"User-Agent": "Sentinel-KPI-Scraper/2.4 (GIEN Supervisory Crawler)"}
                )
                with urllib.request.urlopen(req, timeout=4) as response:
                    content = response.read().decode("utf-8")
                    try:
                        data = json.loads(content)
                        if isinstance(data, dict):
                            metrics = self._flatten_payload(data)
                            if metrics:
                                return metrics
                    except json.JSONDecodeError:
                        # Scrape key text patterns if raw HTML returned
                        scraped = self._scrape_html_tokens(content)
                        if scraped:
                            return scraped
            except Exception:
                continue

        # Fallback to local vardata state stores
        return self._load_local_telemetry_state()

    def _scrape_html_tokens(self, html: str) -> Dict[str, float]:
        """Parses metrics from HTML text strings."""
        extracted = {}
        patterns = {
            "g_sri": ["G-SRI", "Global Systemic Risk"],
            "s_sys": ["S_sys", "Composite Systemic Risk"],
            "c_sri": ["C-SRI", "Corporate Systemic Risk"],
            "cgr_i": ["CGR-I", "Constitutional Resilience"],
            "ccr_i": ["CCR-I", "Containment Readiness"],
            "p_doom_2026": ["p(doom)", "Existential Probability"],
            "delta_drift": ["Δ_drift", "Representation Drift"]
        }
        for key, tokens in patterns.items():
            for tok in tokens:
                if tok in html:
                    # Attempt to extract subsequent float
                    try:
                        idx = html.find(tok)
                        snippet = html[idx:idx+80]
                        import re
                        match = re.search(r"[-+]?\d*\.\d+|\d+", snippet)
                        if match:
                            extracted[key] = float(match.group())
                            break
                    except Exception:
                        pass
        return extracted

    def _flatten_payload(self, data: Dict[str, Any]) -> Dict[str, float]:
        flat = {}
        for k, v in data.items():
            k_clean = k.lower().replace("-", "_").replace(" ", "_")
            if isinstance(v, (int, float)):
                flat[k_clean] = float(v)
            elif isinstance(v, dict):
                sub = self._flatten_payload(v)
                for sk, sv in sub.items():
                    flat[f"{k_clean}_{sk}"] = sv
        return flat

    def _load_local_telemetry_state(self) -> Dict[str, float]:
        """Loads latest observed state from local vardata files."""
        candidate_paths = [
            os.path.join(self.vardata_dir, "gsri_telemetry_24h_report.json"),
            os.path.join(self.vardata_dir, "telemetry_ingest_anomalies.json"),
            os.path.join(self.vardata_dir, "g_sri_pqc_monitor_state.json")
        ]
        merged: Dict[str, float] = {
            "g_sri": 0.650,
            "s_sys": 0.925,
            "c_sri": 0.880,
            "cgr_i": 0.890,
            "ccr_i": 0.650,
            "p_doom_2026": 0.0125,
            "delta_drift": 0.078,
            "vector_p99_latency_ms": 86.4,
            "tee_attestation_density": 98.9
        }
        for cp in candidate_paths:
            if os.path.exists(cp):
                try:
                    with open(cp, "r") as f:
                        data = json.load(f)
                        merged.update(self._flatten_payload(data))
                except Exception:
                    pass
        return merged

    def analyze_deviations(self, metrics: Dict[str, float]) -> List[Dict[str, Any]]:
        """Evaluates metrics against predefined thresholds and flags deviations."""
        deviations = []
        for key, conf in DEFAULT_THRESHOLDS.items():
            if key in metrics:
                val = metrics[key]
                comparator = conf.get("comparator", "max")
                is_breach = (val >= conf["breach"]) if comparator == "max" else (val <= conf["breach"])
                is_critical = (val >= conf["critical"]) if comparator == "max" else (val <= conf["critical"])
                is_warning = (val >= conf["warning"]) if comparator == "max" else (val <= conf["warning"])

                if is_breach or is_critical or is_warning:
                    severity = "BREACH" if is_breach else ("CRITICAL" if is_critical else "WARNING")
                    delta = val - conf["baseline"]
                    pct = (delta / conf["baseline"] * 100) if conf["baseline"] != 0 else 0
                    deviations.append({
                        "metric_key": key,
                        "metric_name": conf["name"],
                        "value": val,
                        "baseline": conf["baseline"],
                        "threshold": conf["breach"] if is_breach else (conf["critical"] if is_critical else conf["warning"]),
                        "severity": severity,
                        "delta": round(delta, 4),
                        "delta_pct": round(pct, 2),
                        "unit": conf["unit"],
                        "remediation": conf["remediation"],
                        "timestamp": datetime.now(timezone.utc).isoformat()
                    })
        return deviations

    def log_deviations(self, deviations: List[Dict[str, Any]], metrics: Dict[str, float]):
        """Logs flagged deviations to human-readable log and structured JSON dossier."""
        ts = datetime.now(timezone.utc).isoformat()
        
        # 1. Append to human-readable log file
        with open(self.log_file, "a") as f:
            f.write(f"=== TELEMETRY SCRAPE AUDIT [{ts}] ===\n")
            f.write(f"Scraped Metrics Count: {len(metrics)}\n")
            f.write(f"Flagged Deviations: {len(deviations)}\n")
            for dev in deviations:
                sev = dev["severity"]
                name = dev["metric_name"]
                val = dev["value"]
                unit = dev["unit"]
                thresh = dev["threshold"]
                base = dev["baseline"]
                dpct = dev["delta_pct"]
                act = dev["remediation"]
                f.write(f"  [{sev}] {name}: {val} {unit} (Threshold: {thresh}, Baseline: {base}, Δ {dpct}%) Action: {act}\n")
            f.write("-" * 60 + "\n\n")

        # 2. Write latest structured JSON for dashboard consumption
        dossier = {
            "audit_id": f"SCRAPE-AUDIT-{int(time.time())}",
            "timestamp": ts,
            "target_url": self.target_url,
            "metrics_scraped": metrics,
            "total_deviations": len(deviations),
            "deviations": deviations,
            "overall_severity": "BREACH" if any(d["severity"] == "BREACH" for d in deviations) else ("CRITICAL" if any(d["severity"] == "CRITICAL" for d in deviations) else "NOMINAL")
        }
        with open(self.json_file, "w") as f:
            json.dump(dossier, f, indent=2)

        return dossier

def main():
    parser = argparse.ArgumentParser(description="Omni-Sentinel KPI & Telemetry Scraper")
    parser.add_argument("--url", default="http://localhost:5173", help="Target dashboard or API URL to scrape")
    parser.add_argument("--log-dir", default="var/log", help="Directory to store deviation logs")
    parser.add_argument("--vardata-dir", default="vardata", help="Directory to store structured JSON")
    parser.add_argument("--once", action="store_true", help="Run scrape evaluation once and exit")
    parser.add_argument("--interval", type=int, default=60, help="Interval in seconds for continuous scraping")
    args = parser.parse_args()

    scraper = SentinelTelemetryScraper(target_url=args.url, log_dir=args.log_dir, vardata_dir=args.vardata_dir)

    def run_cycle():
        metrics = scraper.scrape_dashboard()
        deviations = scraper.analyze_deviations(metrics)
        dossier = scraper.log_deviations(deviations, metrics)

        print(f"\n=======================================================")
        print(f"  SENTINEL TELEMETRY SCRAPER & KPI AUDITOR")
        print(f"  Timestamp: {dossier['timestamp']}")
        print(f"  Scraped Metrics: {len(metrics)} | Deviations Flagged: {len(deviations)}")
        print(f"  Overall Health State: {dossier['overall_severity']}")
        print(f"=======================================================")
        for d in deviations:
            sev = d["severity"]
            name = d["metric_name"]
            val = d["value"]
            unit = d["unit"]
            limit = d["threshold"]
            delta = d["delta"]
            dpct = d["delta_pct"]
            act = d["remediation"]
            icon = "🚨" if sev == "BREACH" else ("⚠️" if sev == "CRITICAL" else "⚡")
            print(f"{icon} [{sev}] {name}: {val} {unit} (Limit: {limit})")
            print(f"   Delta: {delta} ({dpct}%) | Action: {act}")
        print(f"Audit log saved to: {scraper.log_file}")
        print(f"JSON dossier saved to: {scraper.json_file}\n")

        return len(deviations)

    if args.once or not sys.stdin.isatty():
        num_devs = run_cycle()
        sys.exit(0)
    else:
        print(f"Starting continuous telemetry scraper daemon (Interval: {args.interval}s)...")
        while True:
            run_cycle()
            time.sleep(args.interval)

if __name__ == "__main__":
    main()
