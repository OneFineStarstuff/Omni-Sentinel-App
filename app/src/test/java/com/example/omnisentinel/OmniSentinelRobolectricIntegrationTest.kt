package com.example.omnisentinel

import android.app.NotificationManager
import android.content.Context
import androidx.test.core.app.ApplicationProvider
import com.example.omnisentinel.data.SupervisoryAuditRepository
import com.google.firebase.FirebaseApp
import com.google.firebase.FirebaseOptions
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.PersistentCacheSettings
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import java.io.File

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36])
class OmniSentinelRobolectricIntegrationTest {

    private lateinit var context: Context

    @Before
    fun setUp() {
        context = ApplicationProvider.getApplicationContext()
    }

    @Test
    fun evaluateTelemetryAndTriggerNotification_endToEndRobolectricFlow() {
        val corruptedNodes = INITIAL_TEE_ENCLAVES.map { node ->
            if (node.nodeId == "TEE-AMD-01") node.copy(pcrMatch = false, observedDigest = "0xBAD0") else node
        }
        val eval = TelemetryAndComplianceEngine.evaluateTelemetryAndTee(
            gSri = 0.72f,
            teeEnclaves = corruptedNodes
        )

        assertEquals("CRITICAL", eval.overallStatus)
        assertTrue(eval.gsriBreached)
        assertEquals(2, eval.triggeredAlerts.size)

        eval.triggeredAlerts.forEach { event ->
            triggerOsNotification(context, event.title, event.diagnostics)
        }

        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val shadowNm = shadowOf(nm)
        assertEquals(2, shadowNm.allNotifications.size)
    }

    @Test
    fun generateSignedCsvSnapshot_writesSha256AndRsaSignedCsvToCacheDir() {
        val compliance = OscalParserService().data
        val forecasts = listOf(
            AutomatedTrendAnalyzer.analyzeSeries(
                metricId = "g_sri",
                label = "G-SRI",
                values = listOf(0.24f, 0.28f, 0.31f, 0.34f),
                warningThreshold = 0.40f,
                safetyThreshold = 0.65f
            )
        )

        val path = generateSignedCsvSnapshot(context, 0.34f, compliance, forecasts)
        val csvFile = File(path)
        assertTrue("Expected CSV snapshot at $path", csvFile.exists())
        val content = csvFile.readText()
        assertTrue(content.contains("KPI-G_SRI"))
        assertTrue(content.contains("CRYPTOGRAPHIC_SEAL"))
        assertTrue(content.contains("SHA256:"))
    }

    @Test
    fun triggerOsNotification_enqueuesHighPriorityAlertNotification() {
        triggerOsNotification(
            context = context,
            title = "CRITICAL COND-02: TEE/TPM PCR Mismatch",
            message = "TEE-INTEL-02 reported PCR_MATCH=FALSE"
        )

        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val shadowNm = shadowOf(nm)
        assertTrue(shadowNm.allNotifications.isNotEmpty())
    }

    @Test
    fun oscalParserService_simulateScan_transitionsAuditingAndScanningStates() {
        val service = OscalParserService()
        assertTrue(service.data.any { it.status == "Auditing..." })
        assertTrue(service.data.any { it.status == "Scanning..." })

        service.simulateScan()

        val euAiAct = service.data.first { it.framework == "EU AI Act" }
        val nist = service.data.first { it.framework == "NIST AI RMF" }
        assertEquals("Compliant (Annex IV)", euAiAct.status)
        assertEquals("Audited", nist.status)
    }

    @Test
    fun firestoreRepository_configuresPersistentOfflineCache100Mb() {
        val appName = "robolectric-offline-cache-test"
        val app = FirebaseApp.getApps(context).firstOrNull { it.name == appName }
            ?: FirebaseApp.initializeApp(
                context,
                FirebaseOptions.Builder()
                    .setApplicationId("1:123456:android:test")
                    .setProjectId("test-offline-project")
                    .setApiKey("test-api-key")
                    .build(),
                appName
            )
        val firestore = FirebaseFirestore.getInstance(app, "test-offline-db")
        val configured = SupervisoryAuditRepository.configurePersistentOfflineCache(firestore)

        assertTrue(configured)
        val cacheSettings = firestore.firestoreSettings.cacheSettings as? PersistentCacheSettings
        assertNotNull(cacheSettings)
        assertEquals(
            SupervisoryAuditRepository.OFFLINE_CACHE_SIZE_BYTES,
            cacheSettings?.sizeBytes
        )
    }
}
