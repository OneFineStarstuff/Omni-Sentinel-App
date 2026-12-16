# Omni-Sentinel G-SRI Automated Severity Report (GSRI-SEV-1796212520)
- **Generated (UTC):** 2026-12-02T11:55:20.460442+00:00
- **Severity Classification:** CRITICAL
- **Observed G-SRI:** 0.6500 (Warning >= 0.450, Critical >= 0.600)
- **Threshold Delta:** +0.0500
- **6-Hour Projected G-SRI:** 0.7454
- **PQC Signature (FIPS 204 ML-DSA-87):** `mldsa87_b047c7458a61bc27e49beefedcb59d79621d176335f8561d`

## Recommended Containment & Administrative Actions
1. Engage Tier-1 SCRAM cgroup freeze (<= 50 ms) under Protocol SGR-028 / CFE-1.0 CI-007.
2. Enforce 4-hour ELEVATED hysteresis lock across StaR-MoE clusters and restrict high-risk tool egress.
3. Initiate DORA Art. 19 4-hour supervisory initial incident notice and seal S3 Object Lock WORM batch.
