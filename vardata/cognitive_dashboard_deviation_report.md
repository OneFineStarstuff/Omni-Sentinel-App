# Omni-Sentinel Cognitive Execution Environment — Deviation Summary Report
- **Generated (UTC):** `2026-11-24T13:28:14.367700+00:00`
- **Overall Status:** `CRITICAL`
- **Endpoints Probed:** `5` (`1` degraded)
- **Metrics Evaluated:** `10` (`10` deviations)
- **FIPS 204 Seal:** `mldsa87_925296dc62eaad9cab4d8513ed380551e351eef7b129c286`

## Metric Deviations
- **[CRITICAL] `s_sys` = `0.925`** (range `[0.0, 0.35]`, `z=12.36`) — Bounds [0.0, 0.35] violated
- **[CRITICAL] `g_sri` = `0.65`** (range `[0.0, 0.45]`, `z=7.0`) — Bounds [0.0, 0.45] violated
- **[CRITICAL] `c_sri` = `0.88`** (range `[0.0, 0.4]`, `z=8.86`) — Bounds [0.0, 0.4] violated
- **[CRITICAL] `cgr_i` = `0.89`** (range `[0.0, 0.25]`, `z=24.93`) — Bounds [0.0, 0.25] violated
- **[CRITICAL] `ccr_i` = `0.65`** (range `[0.0, 0.55]`, `z=5.41`) — Bounds [0.0, 0.55] violated
- **[CRITICAL] `a_sri` = `0.51`** (range `[0.0, 0.45]`, `z=4.22`) — Bounds [0.0, 0.45] violated
- **[CRITICAL] `p_sri` = `0.44`** (range `[0.0, 0.15]`, `z=14.24`) — Bounds [0.0, 0.15] violated
- **[CRITICAL] `delta_drift` = `0.078`** (range `[0.0, 0.045]`, `z=6.62`) — Bounds [0.0, 0.045] violated
- **[WARNING] `delta_oscal` = `-0.015`** (range `[-0.02, 0.02]`, `z=-3.17`) — Historical norm anomaly |z|=3.17 >= 2.0
- **[CRITICAL] `p_doom_2026` = `0.0125`** (range `[0.0, 0.001]`, `z=60.4`) — Bounds [0.0, 0.001] violated

## Endpoint Health
- `telemetry-core` (`http://127.0.0.1:5173/api/telemetry`): HTTP `200`, `18.5 ms`, breach=`False` (local_fallback_snapshot)
- `systemic-risk-engine` (`http://127.0.0.1:8080/api/systemic-risk`): HTTP `200`, `10.87 ms`, breach=`False` (live_http)
- `star-moe-router` (`http://127.0.0.1:8081/health`): HTTP `200`, `18.5 ms`, breach=`False` (local_fallback_snapshot)
- `rtee-enclave-r4` (`http://127.0.0.1:8082/enclaves/r4`): HTTP `503`, `148.0 ms`, breach=`True` (local_fallback_snapshot)
- `pqc-worm-daemon` (`http://127.0.0.1:8083/worm/status`): HTTP `200`, `18.5 ms`, breach=`False` (local_fallback_snapshot)
