# Omni-Sentinel Compliance Health Report
- **Generated (UTC):** `2026-12-18T08:48:28.025286+00:00`
- **Overall Compliance Health:** `ATTENTION_REQUIRED`
- **PQC WORM S3 Object Lock Verified:** `True` (COMPLIANCE 10Y + LegalHold=ON)
- **PQC WORM Schedule SLA Met (<= 30m):** `False` (Last Batch: `BATCH-PQC-20261202115520-0012`, `22853.13` min ago)
- **TEE/TPM `PCR_MATCH` Status:** `TRUE` (7/7 nodes verified)

## Deviations & Remediation Actions
- **[HIGH] pqc_worm_logger.py / AWS S3 Object Lock**: Latest pqc_worm_logger.py batch commit (BATCH-PQC-20261202115520-0012) is 22853.13m old (exceeds 30m SLA). -> *Remediation:* Run `python3 pqc_worm_logger.py --commit-batch` and enable a 15-minute CronJob.

## PQC Attestation Proof
- `SHA3-384`: `b8dec12f1a710808224766e7eb03e1dbc9b8fb452771d9929463b5a35cd719f92a304f9f08d9f4c9326b7f8ab318f312`
- `ML-DSA-87 (FIPS 204)`: `mldsa87_b8dec12f1a710808224766e7eb03e1dbc9b8fb452771d992...`
