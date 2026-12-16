package com.example.omnisentinel

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Refresh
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
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

data class RagNodeCellMetric(
    val nodeId: String,
    val shardName: String,
    val successRate: Double,
    val latencyMs: Double
)

data class RagSourceHealthItem(
    val sourceName: String,
    val provider: String,
    val connectivityPct: Double,
    val p50LatencyMs: Double,
    val ingestionDocsPerSec: Int,
    val status: String
)

data class FipsMerkleAuditEntry(
    val primitive: String,
    val blockId: String,
    val operation: String,
    val digestStatus: String,
    val latencyMs: Double
)

@Composable
fun VoiceNavigationCommandBar(
    currentTab: Int,
    onNavigateTab: (Int, String) -> Unit
) {
    var isListening by remember { mutableStateOf(false) }
    var lastSpokenCommand by remember { mutableStateOf("Ready — Say 'Telemetry', 'Compliance Matrix', or 'Enterprise Stack'") }

    Card(
        modifier = Modifier
            .fillMaxWidth()
            .testTag("voice_nav_command_bar"),
        colors = CardDefaults.cardColors(containerColor = Color(0xFF0A1122)),
        border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFF06B6D4).copy(alpha = 0.45f))
    ) {
        Column(modifier = Modifier.padding(12.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "SPEECH NAVIGATION COMMANDER",
                    color = Color(0xFF22D3EE),
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold,
                    fontFamily = FontFamily.Monospace
                )
                Button(
                    onClick = { isListening = !isListening },
                    modifier = Modifier.testTag("toggle_voice_nav_button"),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = if (isListening) Color(0xFFBE123C) else Color(0xFF0E7490)
                    ),
                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp)
                ) {
                    Text(
                        text = if (isListening) "VOICE NAV: ON" else "VOICE NAV",
                        fontSize = 10.sp,
                        fontFamily = FontFamily.Monospace
                    )
                }
            }

            Spacer(modifier = Modifier.height(6.dp))
            Text(
                text = lastSpokenCommand,
                color = Color(0xFF94A3B8),
                fontSize = 10.sp,
                fontFamily = FontFamily.Monospace
            )

            Spacer(modifier = Modifier.height(8.dp))
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                val commands = listOf(
                    Triple(0, "Telemetry", "Executive & Telemetry"),
                    Triple(1, "Compliance", "OSCAL Compliance"),
                    Triple(2, "Enterprise", "Enterprise & PQC")
                )
                commands.forEach { (tabIdx, spoken, label) ->
                    OutlinedButton(
                        onClick = {
                            lastSpokenCommand = "Voice Command Recognized: \"$spoken\" -> Routed to $label"
                            onNavigateTab(tabIdx, label)
                        },
                        modifier = Modifier
                            .weight(1f)
                            .testTag("voice_cmd_btn_$tabIdx"),
                        border = androidx.compose.foundation.BorderStroke(
                            1.dp,
                            if (currentTab == tabIdx) Color(0xFF22D3EE) else Color(0xFF334155)
                        ),
                        contentPadding = PaddingValues(horizontal = 6.dp, vertical = 4.dp)
                    ) {
                        Text(
                            text = "\"$spoken\"",
                            color = if (currentTab == tabIdx) Color(0xFF22D3EE) else Color(0xFFCBD5E1),
                            fontSize = 10.sp,
                            fontFamily = FontFamily.Monospace
                        )
                    }
                }
            }
        }
    }
}

@Composable
fun RagHeatmapAndSourceHealthCard() {
    var metricMode by remember { mutableStateOf("LATENCY") }
    var selectedCell by remember { mutableStateOf<RagNodeCellMetric?>(null) }

    val heatmapCells = remember {
        listOf(
            RagNodeCellMetric("US-GOV-01", "HNSW Dense", 99.98, 13.8),
            RagNodeCellMetric("US-GOV-01", "BM25 Sparse", 99.95, 16.4),
            RagNodeCellMetric("EU-FRA-02", "HNSW Dense", 99.91, 19.2),
            RagNodeCellMetric("EU-FRA-02", "BM25 Sparse", 98.35, 56.4),
            RagNodeCellMetric("SG-VER-01", "SCaNN Quant", 99.94, 21.0),
            RagNodeCellMetric("CH-GVA-01", "PQC Anchor", 99.99, 14.5)
        )
    }

    val ragSources = remember {
        listOf(
            RagSourceHealthItem("Pinecone Sovereign", "PINECONE", 99.99, 13.8, 1840, "STREAMING"),
            RagSourceHealthItem("Milvus Confidential", "MILVUS", 99.97, 18.4, 2690, "STREAMING"),
            RagSourceHealthItem("Qdrant Hybrid TDX", "QDRANT", 99.98, 11.2, 2310, "STREAMING"),
            RagSourceHealthItem("Weaviate Air-Gap", "WEAVIATE", 98.74, 34.6, 640, "BACKPRESSURE")
        )
    }

    Card(
        modifier = Modifier
            .fillMaxWidth()
            .testTag("rag_heatmap_and_source_health_card"),
        colors = CardDefaults.cardColors(containerColor = Color(0xFF0F172A)),
        border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFF1E293B))
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "RAG NODE RETRIEVAL HEATMAP & SOURCE HEALTH",
                    color = Color(0xFF22D3EE),
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Bold,
                    fontFamily = FontFamily.Monospace
                )
                Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    listOf("LATENCY", "SUCCESS").forEach { mode ->
                        TextButton(
                            onClick = { metricMode = mode },
                            modifier = Modifier.testTag("rag_heatmap_mode_$mode"),
                            contentPadding = PaddingValues(horizontal = 8.dp, vertical = 2.dp)
                        ) {
                            Text(
                                text = mode,
                                color = if (metricMode == mode) Color(0xFF22D3EE) else Color(0xFF64748B),
                                fontSize = 10.sp,
                                fontFamily = FontFamily.Monospace,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.height(8.dp))

            // Interactive Heatmap Grid
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                heatmapCells.chunked(3).forEach { rowCells ->
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        rowCells.forEach { cell ->
                            val isSpike = cell.latencyMs >= 45.0 || cell.successRate < 99.0
                            val cellColor = if (isSpike) {
                                Color(0xFF7F1D1D)
                            } else if (metricMode == "LATENCY") {
                                Color(0xFF064E3B)
                            } else {
                                Color(0xFF083344)
                            }
                            Box(
                                modifier = Modifier
                                    .weight(1f)
                                    .background(cellColor, RoundedCornerShape(6.dp))
                                    .border(
                                        1.dp,
                                        if (isSpike) Color(0xFFF87171) else Color(0xFF1E293B),
                                        RoundedCornerShape(6.dp)
                                    )
                                    .clickable { selectedCell = cell }
                                    .padding(8.dp)
                            ) {
                                Column {
                                    Text(
                                        text = cell.nodeId,
                                        color = Color.White,
                                        fontSize = 10.sp,
                                        fontWeight = FontWeight.Bold,
                                        fontFamily = FontFamily.Monospace
                                    )
                                    Text(
                                        text = cell.shardName,
                                        color = Color(0xFFCBD5E1),
                                        fontSize = 9.sp,
                                        fontFamily = FontFamily.Monospace
                                    )
                                    Text(
                                        text = if (metricMode == "LATENCY") "${cell.latencyMs}ms" else "${cell.successRate}%",
                                        color = if (isSpike) Color(0xFFFCA5A5) else Color(0xFF34D399),
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.Bold,
                                        fontFamily = FontFamily.Monospace
                                    )
                                }
                            }
                        }
                    }
                }
            }

            selectedCell?.let { cell ->
                Spacer(modifier = Modifier.height(8.dp))
                Text(
                    text = "Selected Node: ${cell.nodeId} (${cell.shardName}) — Success: ${cell.successRate}% | Latency: ${cell.latencyMs}ms",
                    color = Color(0xFF22D3EE),
                    fontSize = 10.sp,
                    fontFamily = FontFamily.Monospace
                )
            }

            Spacer(modifier = Modifier.height(12.dp))
            HorizontalDivider(color = Color(0xFF1E293B))
            Spacer(modifier = Modifier.height(10.dp))

            Text(
                text = "RAG SOURCE HEALTH (CONNECTIVITY • LATENCY • INGESTION)",
                color = Color(0xFF34D399),
                fontSize = 11.sp,
                fontWeight = FontWeight.Bold,
                fontFamily = FontFamily.Monospace
            )
            Spacer(modifier = Modifier.height(6.dp))

            ragSources.forEach { src ->
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(vertical = 4.dp)
                        .background(Color(0xFF020617), RoundedCornerShape(6.dp))
                        .padding(8.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column {
                        Text(
                            text = "${src.sourceName} (${src.provider})",
                            color = Color.White,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            fontFamily = FontFamily.Monospace
                        )
                        Text(
                            text = "Conn: ${src.connectivityPct}% | P50: ${src.p50LatencyMs}ms | Ingest: ${src.ingestionDocsPerSec}/s",
                            color = Color(0xFF94A3B8),
                            fontSize = 10.sp,
                            fontFamily = FontFamily.Monospace
                        )
                    }
                    Text(
                        text = src.status,
                        color = if (src.status == "STREAMING") Color(0xFF22D3EE) else Color(0xFFFBBF24),
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        fontFamily = FontFamily.Monospace
                    )
                }
            }
        }
    }

            Spacer(modifier = Modifier.height(12.dp))
            // Real-Time RAG Health Score & Vector Consistency Widget
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(Color(0xFF030712), RoundedCornerShape(8.dp))
                    .border(1.dp, Color(0xFF1E293B), RoundedCornerShape(8.dp))
                    .padding(10.dp)
                    .testTag("realtime_rag_health_score_widget"),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "REAL-TIME RAG HEALTH & VECTOR CONSISTENCY",
                        color = Color(0xFF38BDF8),
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        fontFamily = FontFamily.Monospace
                    )
                    Text(
                        text = "96.4/100 (OPTIMAL)",
                        color = Color(0xFF34D399),
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        fontFamily = FontFamily.Monospace
                    )
                }
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text("• Vector Consistency: 98.6% (Delta_drift: 0.018)", color = Color(0xFFE2E8F0), fontSize = 9.sp, fontFamily = FontFamily.Monospace)
                    Text("• Retrieval Latency: 8.4ms (p99: 17.2ms)", color = Color(0xFFFDE68A), fontSize = 9.sp, fontFamily = FontFamily.Monospace)
                }
            }
}

@Composable
fun PqcMerkleVerificationWidgetCard() {
    val scope = rememberCoroutineScope()
    var isAuditing by remember { mutableStateOf(false) }
    var auditCount by remember { mutableIntStateOf(142890) }
    var auditEntries by remember {
        mutableStateOf(
            listOf(
                FipsMerkleAuditEntry(
                    "FIPS 203 (ML-KEM-1024)",
                    "BLK-941820",
                    "Kyber-1024 Session Key Decapsulation",
                    "0x99a1f28b...ca56 (MATCH)",
                    0.48
                ),
                FipsMerkleAuditEntry(
                    "FIPS 204 (ML-DSA-87)",
                    "BLK-941820",
                    "Dilithium-5 Lattice Norm & Signature Verify",
                    "0xe3b0c442...b855 (VALID)",
                    1.12
                ),
                FipsMerkleAuditEntry(
                    "FIPS 205 (SLH-DSA-256s)",
                    "BLK-941818",
                    "SPHINCS+ Stateless Hypertree Root Check",
                    "0x32cf0912...df31 (EQUAL)",
                    2.94
                )
            )
        )
    }

    Card(
        modifier = Modifier
            .fillMaxWidth()
            .testTag("pqc_merkle_verification_widget"),
        colors = CardDefaults.cardColors(containerColor = Color(0xFF0F172A)),
        border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFF10B981).copy(alpha = 0.5f))
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "PQC MERKLE-DAG VERIFICATION WIDGET (FIPS 203/204/205)",
                        color = Color(0xFF34D399),
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                        fontFamily = FontFamily.Monospace
                    )
                    Text(
                        text = "Verified Proofs: $auditCount | Status: ${if (isAuditing) "AUDITING..." else "100% SEALED"}",
                        color = Color(0xFF94A3B8),
                        fontSize = 10.sp,
                        fontFamily = FontFamily.Monospace
                    )
                }

                Button(
                    onClick = {
                        if (!isAuditing) {
                            scope.launch {
                                isAuditing = true
                                delay(650)
                                auditCount += 3
                                auditEntries = listOf(
                                    FipsMerkleAuditEntry(
                                        "FIPS 203 (ML-KEM-1024)",
                                        "BLK-941820",
                                        "NTT Ring R_q Key Decapsulation Verified",
                                        "0x99a1f28b...ca56 (PASS)",
                                        0.44
                                    ),
                                    FipsMerkleAuditEntry(
                                        "FIPS 204 (ML-DSA-87)",
                                        "BLK-941819",
                                        "Dilithium5 Matrix-Vector Bound ||z|| < γ1-β",
                                        "0x8f434346...7aa4 (PASS)",
                                        1.09
                                    ),
                                    FipsMerkleAuditEntry(
                                        "FIPS 205 (SLH-DSA-256s)",
                                        "BLK-941818",
                                        "FORS + WOTS+ Merkle-DAG Root Reconstructed",
                                        "0x32cf0912...df31 (PASS)",
                                        2.81
                                    )
                                )
                                isAuditing = false
                            }
                        }
                    },
                    modifier = Modifier.testTag("trigger_manual_merkle_audit_button"),
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF059669)),
                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 6.dp)
                ) {
                    Icon(
                        imageVector = if (isAuditing) Icons.Default.Refresh else Icons.Default.PlayArrow,
                        contentDescription = "Trigger Manual Merkle-DAG Audit",
                        modifier = Modifier.size(14.dp)
                    )
                    Spacer(modifier = Modifier.width(4.dp))
                    Text(
                        text = if (isAuditing) "AUDITING..." else "MANUAL AUDIT",
                        fontSize = 10.sp,
                        fontFamily = FontFamily.Monospace,
                        fontWeight = FontWeight.Bold
                    )
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            auditEntries.forEach { entry ->
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(vertical = 3.dp)
                        .background(Color(0xFF020617), RoundedCornerShape(6.dp))
                        .padding(8.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "${entry.primitive} • ${entry.blockId}",
                            color = Color(0xFF22D3EE),
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            fontFamily = FontFamily.Monospace
                        )
                        Text(
                            text = entry.operation,
                            color = Color(0xFFCBD5E1),
                            fontSize = 9.sp,
                            fontFamily = FontFamily.Monospace
                        )
                        Text(
                            text = entry.digestStatus,
                            color = Color(0xFF34D399),
                            fontSize = 9.sp,
                            fontFamily = FontFamily.Monospace
                        )
                    }
                    Text(
                        text = "${entry.latencyMs}ms",
                        color = Color(0xFFA7F3D0),
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        fontFamily = FontFamily.Monospace
                    )
                }
            }
        }
    }
}
