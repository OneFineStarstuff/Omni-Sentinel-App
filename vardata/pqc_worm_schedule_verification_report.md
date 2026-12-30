# Omni-Sentinel PQC WORM Schedule & TEE/TPM Verification Report

- **Generated (UTC):** `2026-12-24T11:05:16.163915+00:00`
- **Overall Status:** **WARNING_DISCREPANCIES_DETECTED**
- **Target S3 Bucket:** `s3://omni-sentinel-pqc-worm-audit`
- **S3 Object Lock Compliant:** `True`
- **Max Allowed Schedule Gap:** `65 min`
- **TEE/TPM Invariant (`PCR_MATCH=TRUE`):** `TRUE` (7/7 verified)

## WORM Audit Batch & Schedule Summary

| Metric | Value |
| :--- | :--- |
| Total Batches | 12 |
| Committed & Locked | 10 |
| Failed Write Batches | 2 |
| Sequence / Schedule Gaps | 10 |
| Merkle-DAG Chain Intact | True |
| Minutes Since Last Run | 31629.93 |
| Schedule Overdue (min) | 31569.93 |

## Detected Scheduling Discrepancies & Failures

- **[HIGH] FAILED_BATCH_GAP:** Batch BATCH-PQC-20260920035532-0002 has status=FAILED: S3 ObjectLockPutObjectFailed: Bucket compliance lock policy rejection.
- **[CRITICAL] SCHEDULE_TEMPORAL_GAP:** Gap of 33350.9m between BATCH-PQC-20260920035648-0004 and BATCH-PQC-20261013074745-0005 exceeded 65m SLA.
- **[CRITICAL] SCHEDULE_TEMPORAL_GAP:** Gap of 2157.7m between BATCH-PQC-20261013074745-0005 and BATCH-PQC-20261014194530-0006 exceeded 65m SLA.
- **[HIGH] FAILED_BATCH_GAP:** Batch BATCH-PQC-20261014194547-0007 has status=FAILED: AWS S3 Object Lock 403 Access Denied.
- **[CRITICAL] SCHEDULE_TEMPORAL_GAP:** Gap of 16584.0m between BATCH-PQC-20261014194530-0006 and BATCH-PQC-20261026080927-0008 exceeded 65m SLA.
- **[CRITICAL] SCHEDULE_TEMPORAL_GAP:** Gap of 20283.0m between BATCH-PQC-20261026080927-0008 and BATCH-PQC-20261109101225-0009 exceeded 65m SLA.
- **[CRITICAL] SCHEDULE_TEMPORAL_GAP:** Gap of 2875.0m between BATCH-PQC-20261109101225-0009 and BATCH-PQC-20261111100725-0010 exceeded 65m SLA.
- **[CRITICAL] SCHEDULE_TEMPORAL_GAP:** Gap of 7687.6m between BATCH-PQC-20261111100725-0010 and BATCH-PQC-20261116181458-0011 exceeded 65m SLA.
- **[CRITICAL] SCHEDULE_TEMPORAL_GAP:** Gap of 22660.4m between BATCH-PQC-20261116181458-0011 and BATCH-PQC-20261202115520-0012 exceeded 65m SLA.
- **[CRITICAL] MISSED_SCHEDULED_RUN:** pqc_worm_logger.py missed scheduled run at 2026-12-02T12:55:20.138840+00:00 by 31569.93m (max gap 65m).
- **[HIGH] WORM_WRITE_FAILURE:** Batch BATCH-PQC-20260920035532-0002 failed: S3 ObjectLockPutObjectFailed: Bucket compliance lock policy rejection
- **[HIGH] WORM_WRITE_FAILURE:** Batch BATCH-PQC-20261014194547-0007 failed: AWS S3 Object Lock 403 Access Denied

## Cryptographic Forensic Seal

- **Standard:** NIST FIPS 204 (ML-DSA-87) + SHA3-384
- **SHA3-384 Digest:** `95f028fe2a21b7365683c6dd49f415d1a449c929447920831b989caef401c3be0cc69e0d2cd4cd9541e75fe468e42978`
- **Signature Token:** `mldsa87_95f028fe2a21b7365683c6dd49f415d1a449c929447920831b989caef401c3be`
