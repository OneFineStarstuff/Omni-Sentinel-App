package sentinel.eu_trust

# EU AI Act (Regulation (EU) 2024/1689) Art. 9, 15 & 55 Systemic Risk Ceilings
deny[msg] {
  input.observed.s_sys > input.thresholds.max_s_sys
  msg := sprintf(
    "EU AI Act Art. 55 / Art. 9 breach: S_sys %.3f exceeds safe ceiling %.3f",
    [input.observed.s_sys, input.thresholds.max_s_sys],
  )
}

deny[msg] {
  input.observed.g_sri > input.thresholds.max_g_sri
  msg := sprintf(
    "EU AI Act Art. 55 breach: G-SRI %.3f exceeds ceiling %.3f",
    [input.observed.g_sri, input.thresholds.max_g_sri],
  )
}

deny[msg] {
  input.observed.delta_drift > input.thresholds.max_delta_drift
  msg := sprintf(
    "EU AI Act Art. 15 robustness breach: latent drift %.3f exceeds %.3f",
    [input.observed.delta_drift, input.thresholds.max_delta_drift],
  )
}

# EU AI Act Annex IV & Art. 17 Quality Management System Completeness
deny[msg] {
  not input.eu_ai_act_annex_iv_ready
  msg := sprintf(
    "EU AI Act Annex IV / Art. 17 missing compliance artifacts: %v",
    [input.missing_artifacts],
  )
}

# DORA (Regulation (EU) 2022/2554) Art. 9 & NIS2 Art. 21 Cryptographic / RTEE Resilience
deny[msg] {
  input.observed.rtee_coherence < input.thresholds.min_rtee_coherence
  msg := sprintf(
    "DORA Art. 9 / NIS2 Art. 21 breach: RTEE attestation coherence %.2f%% below %.2f%%",
    [input.observed.rtee_coherence, input.thresholds.min_rtee_coherence],
  )
}

deny[msg] {
  not input.dora_ict_controls_present
  msg := "DORA Art. 5-16 ICT risk management UI & readiness tracker missing"
}
