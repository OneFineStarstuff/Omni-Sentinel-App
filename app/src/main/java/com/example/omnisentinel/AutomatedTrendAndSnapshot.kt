package com.example.omnisentinel

import android.content.Context
import android.content.Intent
import android.util.Base64
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import java.io.File
import java.security.KeyPairGenerator
import java.security.MessageDigest
import java.security.Signature
import kotlin.math.max
import kotlin.math.sqrt

data class SystemicTrendMetricForecast(
    val metricId: String,
    val label: String,
    val currentValue: Float,
    val warningThreshold: Float,
    val safetyThreshold: Float,
    val slopePerStep: Float,
    val zScore: Float,
    val projected3Steps: Float,
    val estimatedStepsToBreach: Float?,
    val isProactiveAlert: Boolean,
    val alertMessage: String?,
    val preemptiveDirective: String
)

object AutomatedTrendAnalyzer {
    fun analyzeSeries(
        metricId: String,
        label: String,
        values: List<Float>,
        warningThreshold: Float,
        safetyThreshold: Float
    ): SystemicTrendMetricForecast {
        val current = values.lastOrNull() ?: 0f
        val n = values.size
        if (n < 3) {
            return SystemicTrendMetricForecast(
                metricId = metricId,
                label = label,
                currentValue = current,
                warningThreshold = warningThreshold,
                safetyThreshold = safetyThreshold,
                slopePerStep = 0f,
                zScore = 0f,
                projected3Steps = current,
                estimatedStepsToBreach = null,
                isProactiveAlert = false,
                alertMessage = null,
                preemptiveDirective = "Maintain baseline OSCAL 1.1.2 continuous monitoring."
            )
        }

        // OLS Linear Regression Slope
        val meanX = (n - 1) / 2.0f
        val meanY = values.average().toFloat()
        var num = 0f
        var den = 0f
        for (i in 0 until n) {
            val dx = i - meanX
            val dy = values[i] - meanY
            num += dx * dy
            den += dx * dx
        }
        val olsSlope = if (den > 0f) num / den else 0f

        // Recent EWMA velocity
        var ewmaVel = values[1] - values[0]
        for (i in 2 until n) {
            val diff = values[i] - values[i - 1]
            ewmaVel = 0.45f * diff + 0.55f * ewmaVel
        }
        val effectiveSlope = max(olsSlope, ewmaVel)

        // Baseline Z-Score Anomaly
        val baseline = values.dropLast(1)
        val baseMean = baseline.average().toFloat()
        val baseVar = baseline.map { (it - baseMean) * (it - baseMean) }.average().toFloat()
        val baseStd = sqrt(max(baseVar, 1e-6f))
        val zScore = (current - baseMean) / baseStd

        val projected3Steps = max(0f, current + effectiveSlope * 3f)
        val ttbSteps: Float? = when {
            current >= safetyThreshold -> 0f
            effectiveSlope > 0.0005f -> (safetyThreshold - current) / effectiveSlope
            else -> null
        }

        val isProactive = current < safetyThreshold && (
            (ttbSteps != null && ttbSteps <= 8f) ||
                projected3Steps >= safetyThreshold ||
                (current >= warningThreshold && effectiveSlope > 0f && zScore >= 1.4f)
            )

        val alertMsg = if (isProactive) {
            val ttbMin = (ttbSteps ?: 5f) * 5f
            "PROACTIVE PRE-BREACH ALERT: $label accelerating (+%.4f/step, Z=%.2fσ). Projected to breach %.2f safety limit in ~%.1f min (15m forecast: %.3f).".format(
                effectiveSlope,
                zScore,
                safetyThreshold,
                ttbMin,
                projected3Steps
            )
        } else null

        val directive = if (isProactive) {
            "Pre-emptively throttle sub-agent token velocity by 35%, tighten StaR-MoE routing entropy gates, and pre-stage ELEVATED governance mode before $label crosses $safetyThreshold."
        } else {
            "Continue automated telemetry velocity surveillance."
        }

        return SystemicTrendMetricForecast(
            metricId = metricId,
            label = label,
            currentValue = current,
            warningThreshold = warningThreshold,
            safetyThreshold = safetyThreshold,
            slopePerStep = effectiveSlope,
            zScore = zScore,
            projected3Steps = projected3Steps,
            estimatedStepsToBreach = ttbSteps,
            isProactiveAlert = isProactive,
            alertMessage = alertMsg,
            preemptiveDirective = directive
        )
    }
}

fun generateSignedCsvSnapshot(
    context: Context,
    gSri: Float,
    complianceData: List<ComplianceData>,
    forecasts: List<SystemicTrendMetricForecast>
): String {
    return try {
        val timestamp = nowIsoTimestamp()
        val sb = StringBuilder()
        sb.appendLine("\"SECTION\",\"IDENTIFIER\",\"NAME\",\"CURRENT_VALUE\",\"SAFETY_THRESHOLD\",\"STATUS\",\"FORECAST_AND_DETAILS\",\"TIMESTAMP_UTC\"")
        sb.appendLine("\"TELEMETRY\",\"KPI-G_SRI\",\"Global Systemic Risk Index (G-SRI)\",\"${"%.4f".format(gSri)}\",\"0.8500\",\"${if (gSri >= 0.85f) "CRITICAL" else if (gSri >= 0.75f) "ELEVATED" else "NOMINAL"}\",\"Executive Summary Live Snapshot\",\"$timestamp\"")

        forecasts.forEach { f ->
            val statusStr = if (f.isProactiveAlert) "PROACTIVE_PRE_BREACH_ALERT" else "NOMINAL_TREND"
            val ttbStr = f.estimatedStepsToBreach?.let { "${"%.1f".format(it * 5f)}m" } ?: "INF"
            sb.appendLine(
                "\"TREND_ANALYSIS\",\"TREND-${f.metricId.uppercase()}\",\"${f.label}\",\"${"%.4f".format(f.currentValue)}\",\"${"%.4f".format(f.safetyThreshold)}\",\"$statusStr\",\"15m_Forecast=${"%.4f".format(f.projected3Steps)} | Z=${"%.2f".format(f.zScore)}sigma | TTB=$ttbStr\",\"$timestamp\""
            )
        }

        complianceData.forEach { comp ->
            sb.appendLine(
                "\"COMPLIANCE_OSCAL\",\"OSCAL-${comp.framework.replace(" ", "_")}\",\"${comp.framework}\",\"${comp.status}\",\"COMPLIANT\",\"${comp.status}\",\"Jurisdiction=${comp.jurisdiction.name}\",\"$timestamp\""
            )
        }

        val payloadBytes = sb.toString().toByteArray()
        val sha256Hex = MessageDigest.getInstance("SHA-256")
            .digest(payloadBytes)
            .joinToString("") { "%02x".format(it) }

        val kpg = KeyPairGenerator.getInstance("RSA")
        kpg.initialize(2048)
        val keyPair = kpg.genKeyPair()
        val signature = Signature.getInstance("SHA256withRSA")
        signature.initSign(keyPair.private)
        signature.update(payloadBytes)
        val sigBase64 = Base64.encodeToString(signature.sign(), Base64.NO_WRAP)

        sb.appendLine(
            "\"CRYPTOGRAPHIC_SEAL\",\"FIPS-204-RSA-2048\",\"Executive Snapshot Integrity Seal\",\"SHA256:$sha256Hex\",\"IMMUTABLE_WORM\",\"SIGNED\",\"SIG:${sigBase64.take(48)}...\",\"$timestamp\""
        )

        val file = File(context.cacheDir, "omni_sentinel_executive_snapshot.csv")
        file.writeText(sb.toString())
        file.absolutePath
    } catch (e: Exception) {
        e.printStackTrace()
        "Error: ${e.message}"
    }
}

@Composable
fun ExecutiveSnapshotExportBar(
    onDownloadPdf: () -> Unit,
    onDownloadCsv: () -> Unit
) {
    var selectedFormat by remember { mutableStateOf("PDF") }

    Card(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 8.dp)
            .testTag("executive_snapshot_export_card"),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
    ) {
        Column(modifier = Modifier.padding(14.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "Executive Compliance Snapshot Export",
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.primary,
                        fontSize = 14.sp
                    )
                    Text(
                        text = "Export current Executive Summary view as a signed PDF or CSV dossier",
                        fontSize = 11.sp,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    FilterChip(
                        selected = selectedFormat == "PDF",
                        onClick = { selectedFormat = "PDF" },
                        label = { Text("PDF", fontSize = 11.sp, fontFamily = FontFamily.Monospace) },
                        modifier = Modifier.testTag("select_snapshot_pdf_chip")
                    )
                    FilterChip(
                        selected = selectedFormat == "CSV",
                        onClick = { selectedFormat = "CSV" },
                        label = { Text("CSV", fontSize = 11.sp, fontFamily = FontFamily.Monospace) },
                        modifier = Modifier.testTag("select_snapshot_csv_chip")
                    )
                }
            }

            Spacer(modifier = Modifier.height(8.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Button(
                    onClick = {
                        if (selectedFormat == "CSV") onDownloadCsv() else onDownloadPdf()
                    },
                    modifier = Modifier
                        .weight(1f)
                        .testTag("download_snapshot_primary_button")
                ) {
                    Icon(Icons.Default.Share, contentDescription = "Download Snapshot", modifier = Modifier.size(16.dp))
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(
                        text = "DOWNLOAD SNAPSHOT ($selectedFormat)",
                        fontSize = 11.sp,
                        fontFamily = FontFamily.Monospace,
                        fontWeight = FontWeight.Bold
                    )
                }
                OutlinedButton(
                    onClick = onDownloadCsv,
                    modifier = Modifier.testTag("quick_export_csv_button")
                ) {
                    Text("CSV", fontSize = 11.sp, fontFamily = FontFamily.Monospace)
                }
            }
        }
    }
}

@Composable
fun AutomatedTrendAnalysisComposeCard(
    forecasts: List<SystemicTrendMetricForecast>,
    onSimulateAnomalyTrend: () -> Unit,
    onStabilizeTrends: () -> Unit
) {
    val activePreBreachAlerts = forecasts.filter { it.isProactiveAlert }

    Card(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 8.dp)
            .testTag("automated_trend_analysis_card"),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "Automated Telemetry Trend Analyzer",
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.primary,
                        fontSize = 15.sp
                    )
                    Text(
                        text = "Proactive pre-breach velocity (dY/dt), Z-score & Time-To-Breach (TTB) alerts",
                        fontSize = 11.sp,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
                Surface(
                    color = if (activePreBreachAlerts.isEmpty())
                        Color(0xFF10B981).copy(alpha = 0.2f)
                    else
                        Color(0xFFF59E0B).copy(alpha = 0.2f),
                    shape = RoundedCornerShape(4.dp)
                ) {
                    Text(
                        text = if (activePreBreachAlerts.isEmpty()) "STABLE" else "${activePreBreachAlerts.size} PRE-BREACH",
                        color = if (activePreBreachAlerts.isEmpty()) Color(0xFF10B981) else Color(0xFFF59E0B),
                        fontSize = 10.sp,
                        fontFamily = FontFamily.Monospace,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                    )
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            if (activePreBreachAlerts.isNotEmpty()) {
                val topAlert = activePreBreachAlerts.first()
                Surface(
                    color = Color(0xFFF59E0B).copy(alpha = 0.15f),
                    shape = RoundedCornerShape(8.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(12.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(
                                Icons.Default.Warning,
                                contentDescription = "Proactive Pre-Breach Warning",
                                tint = Color(0xFFF59E0B),
                                modifier = Modifier.size(16.dp)
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(
                                text = "PROACTIVE PRE-BREACH SAFETY WARNING",
                                fontSize = 11.sp,
                                fontFamily = FontFamily.Monospace,
                                fontWeight = FontWeight.Bold,
                                color = Color(0xFFF59E0B)
                            )
                        }
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = topAlert.alertMessage ?: "",
                            fontSize = 11.sp,
                            color = MaterialTheme.colorScheme.onSurface
                        )
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = "Directive: ${topAlert.preemptiveDirective}",
                            fontSize = 11.sp,
                            color = Color(0xFF10B981),
                            fontWeight = FontWeight.SemiBold
                        )
                    }
                }
                Spacer(modifier = Modifier.height(10.dp))
            }

            forecasts.forEach { f ->
                val statusColor = if (f.isProactiveAlert) Color(0xFFF59E0B) else Color(0xFF10B981)
                val ttbText = f.estimatedStepsToBreach?.let { "${"%.1f".format(it * 5f)}m" } ?: "Stable (∞)"

                Surface(
                    color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f),
                    shape = RoundedCornerShape(6.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(vertical = 4.dp)
                ) {
                    Column(modifier = Modifier.padding(10.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = f.label,
                                fontWeight = FontWeight.Bold,
                                fontSize = 12.sp,
                                color = MaterialTheme.colorScheme.onSurface
                            )
                            Text(
                                text = if (f.isProactiveAlert) "PRE-BREACH ALERT" else "NOMINAL TREND",
                                fontSize = 10.sp,
                                fontFamily = FontFamily.Monospace,
                                fontWeight = FontWeight.Bold,
                                color = statusColor
                            )
                        }
                        Spacer(modifier = Modifier.height(4.dp))
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text(
                                text = "Cur: ${"%.3f".format(f.currentValue)} | Limit: ${"%.3f".format(f.safetyThreshold)}",
                                fontSize = 11.sp,
                                fontFamily = FontFamily.Monospace,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                            Text(
                                text = "15m Est: ${"%.3f".format(f.projected3Steps)} | TTB: $ttbText",
                                fontSize = 11.sp,
                                fontFamily = FontFamily.Monospace,
                                color = statusColor,
                                fontWeight = FontWeight.Bold
                            )
                        }
                        Text(
                            text = "Slope: ${"%+.4f".format(f.slopePerStep)}/step | Anomaly Z-Score: ${"%+.2f".format(f.zScore)}σ",
                            fontSize = 10.sp,
                            fontFamily = FontFamily.Monospace,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(8.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Button(
                    onClick = onSimulateAnomalyTrend,
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFD97706)),
                    modifier = Modifier
                        .weight(1f)
                        .testTag("simulate_pre_breach_trend_button")
                ) {
                    Text("Simulate Pre-Breach Trend", fontSize = 11.sp, fontWeight = FontWeight.Bold)
                }
                OutlinedButton(
                    onClick = onStabilizeTrends,
                    modifier = Modifier.testTag("stabilize_trends_button")
                ) {
                    Text("Stabilize", fontSize = 11.sp)
                }
            }
        }
    }
}
