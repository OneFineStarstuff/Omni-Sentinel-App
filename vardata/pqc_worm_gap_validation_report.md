# PQC WORM Logger Execution, Schedule & Gap Validation Report
- **Validated (UTC):** `2026-12-16T09:46:25.431020+00:00`
- **Target Bucket:** `s3://omni-sentinel-pqc-worm-audit`
- **Overall Status:** `GAPS_DETECTED` (Gapless Verified: `False`)
- **Batches Committed / Total:** `10 / 12` (`2` failed)
- **Detected Gaps:** `10` | **Immutability Violations:** `0`
- **Merkle-DAG Intact:** `True` (`29` blocks)

## Detected Sequence, Schedule & Failed-Batch Gaps
- **[HIGH] FAILED_BATCH_GAP**: Batch BATCH-PQC-20260920035532-0002 has status=FAILED: S3 ObjectLockPutObjectFailed: Bucket compliance lock policy rejection.
- **[CRITICAL] SCHEDULE_TEMPORAL_GAP**: Gap of 33350.9m between BATCH-PQC-20260920035648-0004 and BATCH-PQC-20261013074745-0005 exceeded 65m SLA.
- **[CRITICAL] SCHEDULE_TEMPORAL_GAP**: Gap of 2157.7m between BATCH-PQC-20261013074745-0005 and BATCH-PQC-20261014194530-0006 exceeded 65m SLA.
- **[HIGH] FAILED_BATCH_GAP**: Batch BATCH-PQC-20261014194547-0007 has status=FAILED: AWS S3 Object Lock 403 Access Denied.
- **[CRITICAL] SCHEDULE_TEMPORAL_GAP**: Gap of 16584.0m between BATCH-PQC-20261014194530-0006 and BATCH-PQC-20261026080927-0008 exceeded 65m SLA.
- **[CRITICAL] SCHEDULE_TEMPORAL_GAP**: Gap of 20283.0m between BATCH-PQC-20261026080927-0008 and BATCH-PQC-20261109101225-0009 exceeded 65m SLA.
- **[CRITICAL] SCHEDULE_TEMPORAL_GAP**: Gap of 2875.0m between BATCH-PQC-20261109101225-0009 and BATCH-PQC-20261111100725-0010 exceeded 65m SLA.
- **[CRITICAL] SCHEDULE_TEMPORAL_GAP**: Gap of 7687.6m between BATCH-PQC-20261111100725-0010 and BATCH-PQC-20261116181458-0011 exceeded 65m SLA.
- **[CRITICAL] SCHEDULE_TEMPORAL_GAP**: Gap of 22660.4m between BATCH-PQC-20261116181458-0011 and BATCH-PQC-20261202115520-0012 exceeded 65m SLA.
- **[CRITICAL] MISSED_SCHEDULED_RUN**: pqc_worm_logger.py missed scheduled run at 2026-12-02T12:55:20.138840+00:00 by 19971.09m (max gap 65m).

## Forensic Seal
- `SHA3-384`: `e7f7ed825060dfb6810154a3d7cfea1fc723fb2225ec1d7b9accccc6ea77d5082579d7af1bc99c5df8364224ff0f17ec`
- `ML-DSA-87`: `mldsa87_e7f7ed825060dfb6810154a3d7cfea1fc723fb2225ec1d7b...`
