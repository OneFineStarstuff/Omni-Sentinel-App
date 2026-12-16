package com.example.omnisentinel

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test

class TelemetryComplianceEngineUnitTest {

    @Test
    fun evaluateTelemetryAndTee_nominalState_returnsNominalWithNoAlerts() {
        val result = TelemetryAndComplianceEngine.evaluateTelemetryAndTee(
            gSri = 0.24f,
            teeEnclaves = INITIAL_TEE_ENCLAVES
        )

        assertEquals("NOMINAL", result.overallStatus)
        assertFalse(result.gsriBreached)
        assertFalse(result.gsriWarning)
        assertTrue(result.allPcrMatchTrue)
        assertTrue(result.violatedEnclaveIds.isEmpty())
        assertTrue(result.triggeredAlerts.isEmpty())
    }

    @Test
    fun evaluateTelemetryAndTee_gsriExceedsWarningThreshold_returnsWarningAlert() {
        val result = TelemetryAndComplianceEngine.evaluateTelemetryAndTee(
            gSri = 0.48f,
            teeEnclaves = INITIAL_TEE_ENCLAVES
        )

        assertEquals("WARNING", result.overallStatus)
        assertFalse(result.gsriBreached)
        assertTrue(result.gsriWarning)
        assertTrue(result.allPcrMatchTrue)
        assertEquals(1, result.triggeredAlerts.size)
        assertEquals("COND-03-GSRI-WARNING", result.triggeredAlerts.first().conditionCode)
    }

    @Test
    fun evaluateTelemetryAndTee_gsriExceedsCriticalThreshold_returnsCriticalAlert() {
        val result = TelemetryAndComplianceEngine.evaluateTelemetryAndTee(
            gSri = 0.72f,
            teeEnclaves = INITIAL_TEE_ENCLAVES
        )

        assertEquals("CRITICAL", result.overallStatus)
        assertTrue(result.gsriBreached)
        assertFalse(result.gsriWarning)
        assertEquals(1, result.triggeredAlerts.size)
        assertEquals("COND-03-GSRI-CRITICAL", result.triggeredAlerts.first().conditionCode)
    }

    @Test
    fun evaluateTelemetryAndTee_pcrMismatch_triggersCriticalTeeAlert() {
        val corruptedNodes = INITIAL_TEE_ENCLAVES.map { node ->
            if (node.nodeId == "TEE-INTEL-02") {
                node.copy(pcrMatch = false, observedDigest = "0xDEAD...BAD0")
            } else {
                node
            }
        }

        val result = TelemetryAndComplianceEngine.evaluateTelemetryAndTee(
            gSri = 0.22f,
            teeEnclaves = corruptedNodes
        )

        assertEquals("CRITICAL", result.overallStatus)
        assertFalse(result.allPcrMatchTrue)
        assertEquals(listOf("TEE-INTEL-02"), result.violatedEnclaveIds)
        assertEquals(1, result.triggeredAlerts.size)
        assertEquals("COND-02-TEE-PCR-MATCH", result.triggeredAlerts.first().conditionCode)
    }

    @Test
    fun evaluateTelemetryAndTee_digestMismatchEvenWithPcrFlagTrue_triggersCriticalAlert() {
        val tamperedNodes = INITIAL_TEE_ENCLAVES.mapIndexed { index, node ->
            if (index == 0) node.copy(observedDigest = "0xTAMPERED") else node
        }

        val result = TelemetryAndComplianceEngine.evaluateTelemetryAndTee(
            gSri = 0.18f,
            teeEnclaves = tamperedNodes
        )

        assertEquals("CRITICAL", result.overallStatus)
        assertFalse(result.allPcrMatchTrue)
        assertEquals(listOf("TEE-AMD-01"), result.violatedEnclaveIds)
    }

    @Test
    fun generateZeroKnowledgeComplianceReceipt_validScheme_redactsPrivatePayload() {
        val secretPayload = "PROPRIETARY_STAR_MOE_WEIGHT_HASH_INTERNAL_ONLY"
        val receipt = TelemetryAndComplianceEngine.generateZeroKnowledgeComplianceReceipt(
            scheme = "STARK-FRI",
            controlDomain = "Domain 05 (TEE Hardware Coherence)",
            statementClaim = "All 7 enclaves satisfy PCR_MATCH=TRUE under NIST IR 8547",
            privateTelemetryPayload = secretPayload
        )

        assertTrue(receipt.verified)
        assertTrue(receipt.proofId.startsWith("ZKP-"))
        assertTrue(receipt.redactedTelemetryCommitment.startsWith("0x"))
        assertFalse(receipt.redactedTelemetryCommitment.contains(secretPayload))
        assertEquals(1420, receipt.verificationLatencyMs)
    }

    @Test
    fun generateZeroKnowledgeComplianceReceipt_unsupportedScheme_returnsUnverified() {
        val receipt = TelemetryAndComplianceEngine.generateZeroKnowledgeComplianceReceipt(
            scheme = "PLAINTEXT_NO_ZKP",
            controlDomain = "Domain 01",
            statementClaim = "Test",
            privateTelemetryPayload = "secret"
        )

        assertFalse(receipt.verified)
    }

    @Test
    fun automatedTrendAnalyzer_acceleratingSeries_raisesProactivePreBreachAlert() {
        val forecast = AutomatedTrendAnalyzer.analyzeSeries(
            metricId = "g_sri",
            label = "G-SRI",
            values = listOf(0.50f, 0.56f, 0.62f, 0.68f, 0.74f, 0.79f),
            warningThreshold = 0.70f,
            safetyThreshold = 0.85f
        )

        assertTrue(forecast.slopePerStep > 0f)
        assertTrue(forecast.isProactiveAlert)
        assertNotNull(forecast.alertMessage)
        assertNotNull(forecast.estimatedStepsToBreach)
    }
}
