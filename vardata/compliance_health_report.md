# Omni-Sentinel Compliance Health Report
- **Generated (UTC):** `2026-11-26T11:34:01.656643+00:00`
- **Overall Compliance Health:** `ATTENTION_REQUIRED`
- **PQC WORM S3 Object Lock Verified:** `True` (COMPLIANCE 10Y + LegalHold=ON)
- **PQC WORM Schedule SLA Met (<= 30m):** `False` (Last Batch: `BATCH-PQC-20261116181458-0011`, `13999.05` min ago)
- **TEE/TPM `PCR_MATCH` Status:** `TRUE` (7/7 nodes verified)

## Deviations & Remediation Actions
- **[HIGH] pqc_worm_logger.py / AWS S3 Object Lock**: Latest pqc_worm_logger.py batch commit (BATCH-PQC-20261116181458-0011) is 13999.05m old (exceeds 30m SLA). -> *Remediation:* Run `python3 pqc_worm_logger.py --commit-batch` and enable a 15-minute CronJob.

## PQC Attestation Proof
- `SHA3-384`: `14cdbd5fcba1a6472181fcfddb798d5c150a5344eb97065bba5dbb1a4bcd68b251ff738bd889cfef846e9a8fcd1bfe60`
- `ML-DSA-87 (FIPS 204)`: `mldsa87_14cdbd5fcba1a6472181fcfddb798d5c150a5344eb97065b...`
