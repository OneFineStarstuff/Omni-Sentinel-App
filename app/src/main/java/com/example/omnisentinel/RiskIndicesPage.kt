package com.example.omnisentinel

import android.widget.Toast
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.patrykandpatrick.vico.compose.axis.horizontal.rememberBottomAxis
import com.patrykandpatrick.vico.compose.axis.vertical.rememberStartAxis
import com.patrykandpatrick.vico.compose.chart.Chart
import com.patrykandpatrick.vico.compose.chart.line.lineChart
import com.patrykandpatrick.vico.core.entry.FloatEntry
import com.patrykandpatrick.vico.core.entry.entryModelOf

@Composable
fun RiskIndicesPage(
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    var isSimulatingSpike by remember { mutableStateOf(false) }

    // Live G-SRI and Cognitive Drift Series
    var gSriHistory by remember {
        mutableStateOf(listOf(0.34f, 0.36f, 0.39f, 0.43f, 0.48f, 0.54f, 0.59f, 0.63f, 0.65f, 0.68f))
    }
    var driftHistory by remember {
        mutableStateOf(listOf(0.035f, 0.038f, 0.042f, 0.047f, 0.053f, 0.061f, 0.068f, 0.074f, 0.078f, 0.082f))
    }

    val gSriEntries = remember(gSriHistory) {
        gSriHistory.mapIndexed { idx, fl -> FloatEntry(idx.toFloat(), fl) }
    }
    val driftEntries = remember(driftHistory) {
        driftHistory.mapIndexed { idx, fl -> FloatEntry(idx.toFloat(), fl * 5f) } // Scaled for dual-axis visibility
    }
    val vicoChartModel = remember(gSriEntries, driftEntries) {
        entryModelOf(gSriEntries, driftEntries)
    }

    // Cognitive Stability Score
    val stabilityIndex = remember(gSriHistory, driftHistory) {
        val lastGsri = gSriHistory.last()
        val lastDrift = driftHistory.last()
        val penalty = (lastGsri * 20f) + (lastDrift * 100f)
        (100f - penalty).coerceIn(60f, 99.9f)
    }

    Card(
        modifier = modifier
            .fillMaxWidth()
            .testTag("risk_indices_page_dashboard"),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant),
        shape = RoundedCornerShape(12.dp)
    ) {
        Column(modifier = Modifier.padding(14.dp)) {
            // Header
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(
                        imageVector = Icons.Default.PlayArrow,
                        contentDescription = "Risk Indices Dashboard",
                        tint = MaterialTheme.colorScheme.primary,
                        modifier = Modifier.size(20.dp)
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Column {
                        Text(
                            text = "RISK INDICES & COGNITIVE STABILITY",
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Bold,
                            fontFamily = FontFamily.Monospace,
                            color = MaterialTheme.colorScheme.primary
                        )
                        Text(
                            text = "Vico Real-Time G-SRI Drift Telemetry & Invariant Bounds",
                            fontSize = 10.sp,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }

                Box(
                    modifier = Modifier
                        .background(
                            if (stabilityIndex > 80f) Color(0xFF10B981).copy(alpha = 0.2f)
                            else Color(0xFFEF4444).copy(alpha = 0.2f),
                            RoundedCornerShape(6.dp)
                        )
                        .padding(horizontal = 8.dp, vertical = 4.dp)
                ) {
                    Text(
                        text = if (stabilityIndex > 80f) "STABLE" else "ELEVATED DRIFT",
                        fontSize = 9.sp,
                        fontWeight = FontWeight.Bold,
                        fontFamily = FontFamily.Monospace,
                        color = if (stabilityIndex > 80f) Color(0xFF34D399) else Color(0xFFEF4444)
                    )
                }
            }

            Spacer(modifier = Modifier.height(12.dp))

            // Cognitive Stability Overview Banner
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(Color(0xFF020617), RoundedCornerShape(8.dp))
                    .padding(10.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column {
                    Text(
                        text = "COGNITIVE STABILITY INDEX",
                        fontSize = 9.sp,
                        fontFamily = FontFamily.Monospace,
                        color = Color(0xFF64748B)
                    )
                    Text(
                        text = "${String.format("%.1f", stabilityIndex)}%",
                        fontSize = 18.sp,
                        fontWeight = FontWeight.Bold,
                        fontFamily = FontFamily.Monospace,
                        color = if (stabilityIndex > 80f) Color(0xFF10B981) else Color(0xFFF59E0B)
                    )
                    Text(
                        text = "Target Floor: > 90.0% Nominal",
                        fontSize = 8.sp,
                        color = Color(0xFF475569)
                    )
                }

                Column(horizontalAlignment = Alignment.End) {
                    Text(
                        text = "CURRENT G-SRI VELOCITY",
                        fontSize = 9.sp,
                        fontFamily = FontFamily.Monospace,
                        color = Color(0xFF64748B)
                    )
                    Text(
                        text = "${gSriHistory.last()} index",
                        fontSize = 14.sp,
                        fontWeight = FontWeight.Bold,
                        fontFamily = FontFamily.Monospace,
                        color = Color(0xFF38BDF8)
                    )
                    Text(
                        text = "Δ_drift: +${driftHistory.last()} Δ (Wasserstein-1)",
                        fontSize = 9.sp,
                        fontFamily = FontFamily.Monospace,
                        color = Color(0xFFA78BFA)
                    )
                }
            }

            Spacer(modifier = Modifier.height(12.dp))

            // Vico Line Chart Container
            Text(
                text = "REAL-TIME G-SRI & REPRESENTATION DRIFT TRAJECTORY",
                fontSize = 10.sp,
                fontWeight = FontWeight.Bold,
                fontFamily = FontFamily.Monospace,
                color = Color(0xFF94A3B8)
            )

            Spacer(modifier = Modifier.height(6.dp))

            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(200.dp)
                    .background(Color(0xFF020617), RoundedCornerShape(8.dp))
                    .border(1.dp, Color(0xFF1E293B), RoundedCornerShape(8.dp))
                    .padding(8.dp)
            ) {
                Chart(
                    chart = lineChart(),
                    model = vicoChartModel,
                    startAxis = rememberStartAxis(),
                    bottomAxis = rememberBottomAxis(),
                    modifier = Modifier.fillMaxSize()
                )
            }

            Spacer(modifier = Modifier.height(6.dp))

            // Chart Legend
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.Center,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Box(modifier = Modifier.size(8.dp).clip(CircleShape).background(Color(0xFF06B6D4)))
                Spacer(modifier = Modifier.width(4.dp))
                Text("Series 1: G-SRI (Systemic Contagion)", fontSize = 9.sp, fontFamily = FontFamily.Monospace, color = Color(0xFFCBD5E1))
                Spacer(modifier = Modifier.width(12.dp))
                Box(modifier = Modifier.size(8.dp).clip(CircleShape).background(Color(0xFFA855F7)))
                Spacer(modifier = Modifier.width(4.dp))
                Text("Series 2: Δ_drift (Normalized 5x)", fontSize = 9.sp, fontFamily = FontFamily.Monospace, color = Color(0xFFCBD5E1))
            }

            Spacer(modifier = Modifier.height(12.dp))

            // Quick Telemetry Invariant Badges
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                listOf(
                    Triple("S_sys", "0.925", Color(0xFFEF4444)),
                    Triple("C-SRI", "0.880", Color(0xFFEF4444)),
                    Triple("CGR-I", "0.890", Color(0xFFF59E0B)),
                    Triple("CCR-I", "0.650", Color(0xFFEF4444))
                ).forEach { (lbl, valStr, color) ->
                    Card(
                        modifier = Modifier.weight(1f),
                        colors = CardDefaults.cardColors(containerColor = Color(0xFF020617)),
                        shape = RoundedCornerShape(6.dp)
                    ) {
                        Column(modifier = Modifier.padding(6.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                            Text(lbl, fontSize = 8.sp, fontFamily = FontFamily.Monospace, color = Color(0xFF64748B))
                            Text(valStr, fontSize = 11.sp, fontWeight = FontWeight.Bold, fontFamily = FontFamily.Monospace, color = color)
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            // Action Buttons
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedButton(
                    onClick = {
                        isSimulatingSpike = !isSimulatingSpike
                        if (isSimulatingSpike) {
                            gSriHistory = listOf(0.40f, 0.44f, 0.49f, 0.55f, 0.62f, 0.69f, 0.74f, 0.79f, 0.83f, 0.85f)
                            driftHistory = listOf(0.04f, 0.05f, 0.06f, 0.07f, 0.08f, 0.09f, 0.10f, 0.11f, 0.12f, 0.13f)
                            Toast.makeText(context, "Simulated cognitive drift surge", Toast.LENGTH_SHORT).show()
                        } else {
                            gSriHistory = listOf(0.34f, 0.36f, 0.39f, 0.43f, 0.48f, 0.54f, 0.59f, 0.63f, 0.65f, 0.68f)
                            driftHistory = listOf(0.035f, 0.038f, 0.042f, 0.047f, 0.053f, 0.061f, 0.068f, 0.074f, 0.078f, 0.082f)
                            Toast.makeText(context, "Telemetry reset to nominal baseline", Toast.LENGTH_SHORT).show()
                        }
                    },
                    modifier = Modifier.weight(1f).testTag("simulate_drift_spike_button"),
                    shape = RoundedCornerShape(8.dp),
                    contentPadding = PaddingValues(vertical = 8.dp)
                ) {
                    Icon(Icons.Default.Refresh, contentDescription = null, modifier = Modifier.size(14.dp))
                    Spacer(modifier = Modifier.width(4.dp))
                    Text(if (isSimulatingSpike) "RESET BASELINE" else "SIMULATE SURGE", fontSize = 10.sp, fontFamily = FontFamily.Monospace, fontWeight = FontWeight.Bold)
                }

                Button(
                    onClick = {
                        Toast.makeText(context, "Cognitive stability snapshot exported to WORM ledger", Toast.LENGTH_SHORT).show()
                    },
                    modifier = Modifier.weight(1f).testTag("export_cognitive_stability_snapshot_button"),
                    shape = RoundedCornerShape(8.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.primary),
                    contentPadding = PaddingValues(vertical = 8.dp)
                ) {
                    Icon(Icons.Default.Share, contentDescription = null, modifier = Modifier.size(14.dp))
                    Spacer(modifier = Modifier.width(4.dp))
                    Text("EXPORT AUDIT SNAPSHOT", fontSize = 10.sp, fontFamily = FontFamily.Monospace, fontWeight = FontWeight.Bold)
                }
            }
        }
    }
}
