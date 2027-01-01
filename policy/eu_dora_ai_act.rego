package sentinel.eu_trust

# EU AI Act (Regulation (EU) 2024/1689) Art. 9, 15 & 55 systemic-risk ceilings,
# Annex IV / Art. 17 QMS completeness, and DORA (Regulation (EU) 2022/2554)
# Art. 9 plus NIS2 (Directive (EU) 2022/2555) Art. 21 resilience checks.
#
# Rego v1 syntax (OPA 1.x and later). The previous v0 form (`deny[msg] { ... }`)
# is a parse error under OPA 1.x, so this gate failed closed on syntax and never
# evaluated a single policy. A parse error is NOT a compliance finding; it is an
# unevaluated gate. Keep this file parse-clean and prove both directions in test.

deny contains msg if {
	input.observed.s_sys > input.thresholds.max_s_sys
	msg := sprintf(
		"EU AI Act Art. 55 / Art. 9 breach: S_sys %.3f exceeds safe ceiling %.3f",
		[input.observed.s_sys, input.thresholds.max_s_sys],
	)
}

deny contains msg if {
	input.observed.g_sri > input.thresholds.max_g_sri
	msg := sprintf(
		"EU AI Act Art. 55 breach: G-SRI %.3f exceeds ceiling %.3f",
		[input.observed.g_sri, input.thresholds.max_g_sri],
	)
}

deny contains msg if {
	input.observed.delta_drift > input.thresholds.max_delta_drift
	msg := sprintf(
		"EU AI Act Art. 15 robustness breach: latent drift %.3f exceeds %.3f",
		[input.observed.delta_drift, input.thresholds.max_delta_drift],
	)
}

# EU AI Act Annex IV & Art. 17 Quality Management System completeness.
deny contains msg if {
	not input.eu_ai_act_annex_iv_ready
	msg := sprintf(
		"EU AI Act Annex IV / Art. 17 missing compliance artifacts: %v",
		[input.missing_artifacts],
	)
}

deny contains msg if {
	not input.eu_ai_act_art17_qms_active
	msg := "EU AI Act Art. 17 quality management system not active"
}

# DORA Art. 9 & NIS2 Art. 21 cryptographic / RTEE attestation resilience.
deny contains msg if {
	input.observed.rtee_coherence < input.thresholds.min_rtee_coherence
	msg := sprintf(
		"DORA Art. 9 / NIS2 Art. 21 breach: RTEE attestation coherence %.2f%% below %.2f%%",
		[input.observed.rtee_coherence, input.thresholds.min_rtee_coherence],
	)
}

deny contains msg if {
	not input.dora_ict_controls_present
	msg := "DORA Art. 5-16 ICT risk management UI and readiness tracker missing"
}

# DORA Art. 12 logging: a WORM batch older than the declared SLA is a finding.
deny contains msg if {
	input.observed.worm_max_delay_min > input.thresholds.max_worm_delay_min
	msg := sprintf(
		"DORA Art. 12 logging breach: WORM batch delay %d min exceeds %d min",
		[input.observed.worm_max_delay_min, input.thresholds.max_worm_delay_min],
	)
}
