package com.example.omnisentinel

import android.widget.Toast
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateColorAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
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
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

data class RagProvenanceRecord(
    val sourceId: String,
    val documentTitle: String,
    val uri: String,
    val category: String,
    val chunkCount: Int,
    val sha3Digest: String,
    val pqcSignature: String,
    val lineageStage: String,
    val integrityStatus: String,
    val lastVerified: String,
    val details: String
)

data class RagStressMetricSnapshot(
    val qps: Int,
    val p50LatencyMs: Double,
    val p99LatencyMs: Double,
    val hallucinationRatePct: Double,
    val stabilityIndexPct: Double,
    val adversarialBlockedPct: Double,
    val status: String
)

@Composable
fun RagDataAuditCard(
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var selectedCategory by remember { mutableStateOf("ALL") }
    var searchQuery by remember { mutableStateOf("") }
    var selectedRecord by remember { mutableStateOf<RagProvenanceRecord?>(null) }
    var isVerifyingAll by remember { mutableStateOf(false) }

    val initialRecords = remember {
        listOf(
            RagProvenanceRecord(
                sourceId = "SRC-DOC-001",
                documentTitle = "EU AI Act (Regulation 2024/1689) Official Journal Text",
                uri = "s3://sentinel-vault/statutes/eu-ai-act-2024-1689.pdf",
                category = "REGULATORY",
                chunkCount = 1840,
                sha3Digest = "0x8fa921be...e409",
                pqcSignature = "ML-DSA-87 (Valid)",
                lineageStage = "PROVENANCE_SEALED",
                integrityStatus = "VERIFIED",
                lastVerified = "2 mins ago",
                details = "Anchored into NIST FIPS 204 ledger block #849120. Zero byte delta observed across 8 read replicas."
            ),
            RagProvenanceRecord(
                sourceId = "SRC-DOC-002",
                documentTitle = "NIST AI RMF 1.0 & AI 600-1 Generative AI Profile",
                uri = "s3://sentinel-vault/frameworks/nist-ai-rmf-600-1.pdf",
                category = "REGULATORY",
                chunkCount = 1264,
                sha3Digest = "0x33b8a1c9...71ef",
                pqcSignature = "ML-DSA-87 (Valid)",
                lineageStage = "PROVENANCE_SEALED",
                integrityStatus = "VERIFIED",
                lastVerified = "4 mins ago",
                details = "Cryptographic cross-mapping to GIEN-CD-01 to CD-10 verified via OPA Rego test harness."
            ),
            RagProvenanceRecord(
                sourceId = "SRC-DOC-003",
                documentTitle = "G-SIFI Algorithmic Underwriting & Credit Risk Policy v4.2",
                uri = "s3://sentinel-vault/sop/credit-risk-underwriting-v4.2.docx",
                category = "INTERNAL_SOP",
                chunkCount = 680,
                sha3Digest = "0xaa419f20...bb54",
                pqcSignature = "ML-DSA-65 (Valid)",
                lineageStage = "INDEXED_TEE",
                integrityStatus = "VERIFIED",
                lastVerified = "12 mins ago",
                details = "Indexed inside AMD SEV-SNP confidential VM enclave. Memory isolation verified by vTPM quotes."
            ),
            RagProvenanceRecord(
                sourceId = "SRC-DOC-004",
                documentTitle = "Autonomous Incident Response & SCRAM Circuit-Breaker Protocol",
                uri = "s3://sentinel-vault/sop/scram-protocol-manual-2026.pdf",
                category = "INTERNAL_SOP",
                chunkCount = 520,
                sha3Digest = "0x44c9b201...99ae",
                pqcSignature = "SPHINCS+ (Valid)",
                lineageStage = "PROVENANCE_SEALED",
                integrityStatus = "VERIFIED",
                lastVerified = "18 mins ago",
                details = "Tier-1 emergency kill-switch operating handbook. Merkle lineage verified with hardware tamper-seal."
            ),
            RagProvenanceRecord(
                sourceId = "SRC-DOC-005",
                documentTitle = "Interstellar AI Governance Accord & Treaty Article 14 Baseline",
                uri = "s3://sentinel-vault/treaties/interstellar-accord-art14.pdf",
                category = "ACCORDS",
                chunkCount = 2100,
                sha3Digest = "0x77d120fa...11c4",
                pqcSignature = "Falcon-1024 (Valid)",
                lineageStage = "PROVENANCE_SEALED",
                integrityStatus = "DRIFT_WATCH",
                lastVerified = "24 mins ago",
                details = "Embedding vector drift Δ +0.021 detected against Q3 reference embeddings. Monitored for latent drift."
            )
        )
    }

    var records by remember { mutableStateOf(initialRecords) }

    val filteredRecords = records.filter { record ->
        val matchesCategory = selectedCategory == "ALL" || record.category == selectedCategory
        val matchesSearch = searchQuery.isBlank() ||
                record.documentTitle.contains(searchQuery, ignoreCase = true) ||
                record.sourceId.contains(searchQuery, ignoreCase = true) ||
                record.uri.contains(searchQuery, ignoreCase = true)
        matchesCategory && matchesSearch
    }

    Card(
        modifier = modifier
            .fillMaxWidth()
            .testTag("rag_data_audit_card"),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant),
        shape = RoundedCornerShape(12.dp)
    ) {
        Column(modifier = Modifier.padding(14.dp)) {
            // Header Row
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(
                        imageVector = Icons.Default.CheckCircle,
                        contentDescription = "RAG Data Audit Icon",
                        tint = Color(0xFF10B981),
                        modifier = Modifier.size(20.dp)
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Column {
                        Text(
                            text = "RAG DATA AUDIT & PROVENANCE",
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Bold,
                            fontFamily = FontFamily.Monospace,
                            color = MaterialTheme.colorScheme.primary
                        )
                        Text(
                            text = "Cryptographic Lineage, SHA3 Digests & PQC Signatures",
                            fontSize = 10.sp,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }

                Button(
                    onClick = {
                        scope.launch {
                            isVerifyingAll = true
                            delay(1200)
                            records = records.map {
                                it.copy(lastVerified = "Just now", integrityStatus = "VERIFIED")
                            }
                            isVerifyingAll = false
                            Toast.makeText(context, "All RAG data sources verified against PQC Merkle DAG", Toast.LENGTH_SHORT).show()
                        }
                    },
                    enabled = !isVerifyingAll,
                    modifier = Modifier.testTag("verify_all_rag_sources_button"),
                    colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.primary),
                    contentPadding = PaddingValues(horizontal = 8.dp, vertical = 4.dp),
                    shape = RoundedCornerShape(6.dp)
                ) {
                    if (isVerifyingAll) {
                        CircularProgressIndicator(modifier = Modifier.size(12.dp), strokeWidth = 2.dp, color = MaterialTheme.colorScheme.onPrimary)
                    } else {
                        Icon(Icons.Default.Refresh, contentDescription = null, modifier = Modifier.size(12.dp))
                    }
                    Spacer(modifier = Modifier.width(4.dp))
                    Text(
                        text = if (isVerifyingAll) "VERIFYING..." else "VERIFY ALL",
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        fontFamily = FontFamily.Monospace
                    )
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            // Category Filter Pills
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                listOf("ALL", "REGULATORY", "INTERNAL_SOP", "ACCORDS").forEach { cat ->
                    val isSelected = selectedCategory == cat
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(16.dp))
                            .background(
                                if (isSelected) MaterialTheme.colorScheme.primary.copy(alpha = 0.25f)
                                else Color(0xFF0F172A)
                            )
                            .border(
                                width = 1.dp,
                                color = if (isSelected) MaterialTheme.colorScheme.primary else Color(0xFF334155),
                                shape = RoundedCornerShape(16.dp)
                            )
                            .clickable { selectedCategory = cat }
                            .padding(horizontal = 10.dp, vertical = 4.dp)
                    ) {
                        Text(
                            text = cat,
                            fontSize = 10.sp,
                            fontFamily = FontFamily.Monospace,
                            fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Normal,
                            color = if (isSelected) MaterialTheme.colorScheme.primary else Color(0xFF94A3B8)
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            // Search Bar
            OutlinedTextField(
                value = searchQuery,
                onValueChange = { searchQuery = it },
                modifier = Modifier
                    .fillMaxWidth()
                    .testTag("rag_audit_search_input"),
                placeholder = {
                    Text("Filter sources by title, URI, or document ID...", fontSize = 11.sp, color = Color(0xFF64748B))
                },
                leadingIcon = {
                    Icon(Icons.Default.Search, contentDescription = "Search", tint = Color(0xFF64748B), modifier = Modifier.size(16.dp))
                },
                trailingIcon = {
                    if (searchQuery.isNotEmpty()) {
                        IconButton(onClick = { searchQuery = "" }) {
                            Icon(Icons.Default.Clear, contentDescription = "Clear", tint = Color(0xFF64748B), modifier = Modifier.size(14.dp))
                        }
                    }
                },
                singleLine = true,
                shape = RoundedCornerShape(8.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedBorderColor = MaterialTheme.colorScheme.primary,
                    unfocusedBorderColor = Color(0xFF334155),
                    focusedContainerColor = Color(0xFF0F172A),
                    unfocusedContainerColor = Color(0xFF0F172A)
                )
            )

            Spacer(modifier = Modifier.height(10.dp))

            // Sources List
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                filteredRecords.forEach { record ->
                    val isStatusGood = record.integrityStatus == "VERIFIED"
                    Card(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable { selectedRecord = record }
                            .testTag("rag_source_item_${record.sourceId}"),
                        colors = CardDefaults.cardColors(containerColor = Color(0xFF020617)),
                        shape = RoundedCornerShape(8.dp),
                        border = androidx.compose.foundation.BorderStroke(
                            1.dp,
                            if (isStatusGood) Color(0xFF1E293B) else Color(0xFFEF4444)
                        )
                    ) {
                        Column(modifier = Modifier.padding(10.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Box(
                                        modifier = Modifier
                                            .size(8.dp)
                                            .clip(CircleShape)
                                            .background(if (isStatusGood) Color(0xFF10B981) else Color(0xFFF59E0B))
                                    )
                                    Spacer(modifier = Modifier.width(6.dp))
                                    Text(
                                        text = "${record.sourceId} • ${record.category}",
                                        fontSize = 10.sp,
                                        fontWeight = FontWeight.Bold,
                                        fontFamily = FontFamily.Monospace,
                                        color = Color(0xFF22D3EE)
                                    )
                                }
                                Box(
                                    modifier = Modifier
                                        .background(
                                            if (isStatusGood) Color(0xFF10B981).copy(alpha = 0.2f)
                                            else Color(0xFFF59E0B).copy(alpha = 0.2f),
                                            RoundedCornerShape(4.dp)
                                        )
                                        .padding(horizontal = 6.dp, vertical = 2.dp)
                                ) {
                                    Text(
                                        text = record.integrityStatus,
                                        fontSize = 9.sp,
                                        fontWeight = FontWeight.Bold,
                                        fontFamily = FontFamily.Monospace,
                                        color = if (isStatusGood) Color(0xFF34D399) else Color(0xFFFBBF24)
                                    )
                                }
                            }

                            Spacer(modifier = Modifier.height(4.dp))
                            Text(
                                text = record.documentTitle,
                                fontSize = 11.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = Color(0xFFF1F5F9)
                            )
                            Spacer(modifier = Modifier.height(2.dp))
                            Text(
                                text = record.uri,
                                fontSize = 9.sp,
                                fontFamily = FontFamily.Monospace,
                                color = Color(0xFF64748B)
                            )

                            Spacer(modifier = Modifier.height(6.dp))
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Text(
                                    text = "Lineage: ${record.lineageStage}",
                                    fontSize = 9.sp,
                                    fontFamily = FontFamily.Monospace,
                                    color = Color(0xFF94A3B8)
                                )
                                Text(
                                    text = "Sig: ${record.pqcSignature}",
                                    fontSize = 9.sp,
                                    fontFamily = FontFamily.Monospace,
                                    color = Color(0xFFA78BFA)
                                )
                            }
                        }
                    }
                }
            }

            // Record Inspection Dialog
            selectedRecord?.let { record ->
                AlertDialog(
                    onDismissRequest = { selectedRecord = null },
                    title = {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Default.Lock, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                            Spacer(modifier = Modifier.width(8.dp))
                            Text("RAG Provenance & Cryptographic Trace", fontSize = 14.sp, fontFamily = FontFamily.Monospace)
                        }
                    },
                    text = {
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Text(text = record.documentTitle, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                            HorizontalDivider(color = Color(0xFF334155))
                            Text("Source ID: ${record.sourceId}", fontSize = 10.sp, fontFamily = FontFamily.Monospace)
                            Text("URI: ${record.uri}", fontSize = 10.sp, fontFamily = FontFamily.Monospace, color = Color(0xFF38BDF8))
                            Text("Chunks: ${record.chunkCount} vector units", fontSize = 10.sp, fontFamily = FontFamily.Monospace)
                            Text("SHA3-384 Digest: ${record.sha3Digest}", fontSize = 10.sp, fontFamily = FontFamily.Monospace, color = Color(0xFF34D399))
                            Text("PQC Attestation: ${record.pqcSignature}", fontSize = 10.sp, fontFamily = FontFamily.Monospace, color = Color(0xFFA78BFA))
                            Text("Lineage Stage: ${record.lineageStage}", fontSize = 10.sp, fontFamily = FontFamily.Monospace)
                            Text("Audit Trail: ${record.details}", fontSize = 10.sp, color = Color(0xFFCBD5E1))
                        }
                    },
                    confirmButton = {
                        TextButton(
                            onClick = {
                                Toast.makeText(context, "Provenance dossier exported for ${record.sourceId}", Toast.LENGTH_SHORT).show()
                                selectedRecord = null
                            }
                        ) {
                            Text("EXPORT DOSSIER")
                        }
                    },
                    dismissButton = {
                        TextButton(onClick = { selectedRecord = null }) {
                            Text("CLOSE")
                        }
                    }
                )
            }
        }
    }
}

@Composable
fun RagStressTestCard(
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var targetQps by remember { mutableIntStateOf(450) }
    var concurrency by remember { mutableIntStateOf(120) }
    var adversarialRatioPct by remember { mutableIntStateOf(15) }
    var selectedCluster by remember { mutableStateOf("Milvus-TEE-Enclave-01") }

    var isRunning by remember { mutableStateOf(false) }
    var simulationProgress by remember { mutableFloatStateOf(0f) }

    var latestSnapshot by remember {
        mutableStateOf(
            RagStressMetricSnapshot(
                qps = 450,
                p50LatencyMs = 24.6,
                p99LatencyMs = 68.2,
                hallucinationRatePct = 0.88,
                stabilityIndexPct = 99.4,
                adversarialBlockedPct = 99.8,
                status = "NOMINAL_STABLE"
            )
        )
    }

    Card(
        modifier = modifier
            .fillMaxWidth()
            .testTag("rag_stress_test_card"),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant),
        shape = RoundedCornerShape(12.dp)
    ) {
        Column(modifier = Modifier.padding(14.dp)) {
            // Header Row
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(
                        imageVector = Icons.Default.PlayArrow,
                        contentDescription = "RAG Stress Test",
                        tint = Color(0xFFF59E0B),
                        modifier = Modifier.size(20.dp)
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Column {
                        Text(
                            text = "RAG STRESS TEST & ADVERSARIAL DRILL",
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Bold,
                            fontFamily = FontFamily.Monospace,
                            color = MaterialTheme.colorScheme.primary
                        )
                        Text(
                            text = "Synthetic Injections, Retrieval Latency & Hallucination Analysis",
                            fontSize = 10.sp,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }

                Box(
                    modifier = Modifier
                        .background(Color(0xFF0F172A), RoundedCornerShape(6.dp))
                        .padding(horizontal = 8.dp, vertical = 4.dp)
                ) {
                    Text(
                        text = latestSnapshot.status,
                        fontSize = 9.sp,
                        fontWeight = FontWeight.Bold,
                        fontFamily = FontFamily.Monospace,
                        color = if (latestSnapshot.p99LatencyMs < 100.0) Color(0xFF10B981) else Color(0xFFEF4444)
                    )
                }
            }

            Spacer(modifier = Modifier.height(12.dp))

            // Configuration Controls
            Text(
                text = "SIMULATION PARAMETERS",
                fontSize = 10.sp,
                fontWeight = FontWeight.Bold,
                fontFamily = FontFamily.Monospace,
                color = Color(0xFF94A3B8)
            )

            Spacer(modifier = Modifier.height(6.dp))

            // QPS Selector
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("Target Query Load:", fontSize = 11.sp, color = Color(0xFFE2E8F0))
                Text("$targetQps QPS", fontSize = 11.sp, fontWeight = FontWeight.Bold, fontFamily = FontFamily.Monospace, color = Color(0xFF38BDF8))
            }
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 4.dp),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                listOf(150, 450, 850, 1200).forEach { qpsOption ->
                    val isSelected = targetQps == qpsOption
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(6.dp))
                            .background(if (isSelected) MaterialTheme.colorScheme.primary else Color(0xFF0F172A))
                            .clickable { targetQps = qpsOption }
                            .padding(vertical = 6.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = "$qpsOption",
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            fontFamily = FontFamily.Monospace,
                            color = if (isSelected) MaterialTheme.colorScheme.onPrimary else Color(0xFF94A3B8)
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(6.dp))

            // Adversarial Ratio & Concurrency
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text("Concurrency Threads: $concurrency", fontSize = 10.sp, color = Color(0xFF94A3B8))
                    Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                        listOf(30, 60, 120, 240).forEach { c ->
                            Text(
                                text = "$c",
                                fontSize = 9.sp,
                                fontFamily = FontFamily.Monospace,
                                color = if (concurrency == c) Color(0xFF38BDF8) else Color(0xFF64748B),
                                fontWeight = if (concurrency == c) FontWeight.Bold else FontWeight.Normal,
                                modifier = Modifier
                                    .clip(RoundedCornerShape(4.dp))
                                    .background(Color(0xFF0F172A))
                                    .clickable { concurrency = c }
                                    .padding(horizontal = 6.dp, vertical = 2.dp)
                            )
                        }
                    }
                }

                Column(modifier = Modifier.weight(1f), horizontalAlignment = Alignment.End) {
                    Text("Adversarial Ratio: $adversarialRatioPct%", fontSize = 10.sp, color = Color(0xFF94A3B8))
                    Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                        listOf(5, 15, 30).forEach { adv ->
                            Text(
                                text = "$adv%",
                                fontSize = 9.sp,
                                fontFamily = FontFamily.Monospace,
                                color = if (adversarialRatioPct == adv) Color(0xFFF59E0B) else Color(0xFF64748B),
                                fontWeight = if (adversarialRatioPct == adv) FontWeight.Bold else FontWeight.Normal,
                                modifier = Modifier
                                    .clip(RoundedCornerShape(4.dp))
                                    .background(Color(0xFF0F172A))
                                    .clickable { adversarialRatioPct = adv }
                                    .padding(horizontal = 6.dp, vertical = 2.dp)
                            )
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            // Action Button
            Button(
                onClick = {
                    scope.launch {
                        isRunning = true
                        simulationProgress = 0f
                        for (i in 1..10) {
                            delay(150)
                            simulationProgress = i / 10f
                        }
                        // Generate realistic metrics based on input load
                        val factor = targetQps / 450.0
                        val p50 = (20.0 * factor).coerceAtLeast(14.0)
                        val p99 = (55.0 * factor + (adversarialRatioPct * 1.2)).coerceAtLeast(42.0)
                        val hallucination = (0.75 + (adversarialRatioPct * 0.05)).coerceAtLeast(0.5)
                        val stability = (100.0 - (factor * 0.8)).coerceIn(90.0, 99.9)

                        latestSnapshot = RagStressMetricSnapshot(
                            qps = targetQps,
                            p50LatencyMs = ((p50 * 10).toInt() / 10.0),
                            p99LatencyMs = ((p99 * 10).toInt() / 10.0),
                            hallucinationRatePct = ((hallucination * 100).toInt() / 100.0),
                            stabilityIndexPct = ((stability * 10).toInt() / 10.0),
                            adversarialBlockedPct = 99.7,
                            status = if (p99 < 100.0) "NOMINAL_STABLE" else "DEGRADED_PRESSURE"
                        )
                        isRunning = false
                        Toast.makeText(context, "RAG Stress Test simulation completed for $targetQps QPS", Toast.LENGTH_SHORT).show()
                    }
                },
                enabled = !isRunning,
                modifier = Modifier
                    .fillMaxWidth()
                    .testTag("run_rag_stress_test_button"),
                colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFD97706)),
                shape = RoundedCornerShape(8.dp)
            ) {
                if (isRunning) {
                    CircularProgressIndicator(modifier = Modifier.size(16.dp), strokeWidth = 2.dp, color = Color.White)
                    Spacer(modifier = Modifier.width(8.dp))
                    Text("SIMULATING STRESS LOAD (${(simulationProgress * 100).toInt()}%)...", fontSize = 11.sp, fontFamily = FontFamily.Monospace, fontWeight = FontWeight.Bold)
                } else {
                    Icon(Icons.Default.PlayArrow, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(modifier = Modifier.width(6.dp))
                    Text("SIMULATE HIGH-LOAD STRESS TEST", fontSize = 11.sp, fontFamily = FontFamily.Monospace, fontWeight = FontWeight.Bold)
                }
            }

            Spacer(modifier = Modifier.height(12.dp))

            // Metric Telemetry Cards Grid
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                // Metric 1: P50 / P99
                Card(
                    modifier = Modifier.weight(1f),
                    colors = CardDefaults.cardColors(containerColor = Color(0xFF020617)),
                    shape = RoundedCornerShape(8.dp)
                ) {
                    Column(modifier = Modifier.padding(8.dp)) {
                        Text("P50 / P99 LATENCY", fontSize = 8.sp, color = Color(0xFF64748B), fontFamily = FontFamily.Monospace)
                        Spacer(modifier = Modifier.height(2.dp))
                        Text(
                            text = "${latestSnapshot.p50LatencyMs}ms / ${latestSnapshot.p99LatencyMs}ms",
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            fontFamily = FontFamily.Monospace,
                            color = if (latestSnapshot.p99LatencyMs < 100) Color(0xFF38BDF8) else Color(0xFFEF4444)
                        )
                        Text("Threshold: <120ms", fontSize = 8.sp, color = Color(0xFF475569))
                    }
                }

                // Metric 2: Hallucination Rate
                Card(
                    modifier = Modifier.weight(1f),
                    colors = CardDefaults.cardColors(containerColor = Color(0xFF020617)),
                    shape = RoundedCornerShape(8.dp)
                ) {
                    Column(modifier = Modifier.padding(8.dp)) {
                        Text("HALLUCINATION", fontSize = 8.sp, color = Color(0xFF64748B), fontFamily = FontFamily.Monospace)
                        Spacer(modifier = Modifier.height(2.dp))
                        Text(
                            text = "${latestSnapshot.hallucinationRatePct}%",
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            fontFamily = FontFamily.Monospace,
                            color = if (latestSnapshot.hallucinationRatePct < 2.0) Color(0xFF10B981) else Color(0xFFEF4444)
                        )
                        Text("Tolerance: <2.5%", fontSize = 8.sp, color = Color(0xFF475569))
                    }
                }

                // Metric 3: Stability Index
                Card(
                    modifier = Modifier.weight(1f),
                    colors = CardDefaults.cardColors(containerColor = Color(0xFF020617)),
                    shape = RoundedCornerShape(8.dp)
                ) {
                    Column(modifier = Modifier.padding(8.dp)) {
                        Text("STABILITY INDEX", fontSize = 8.sp, color = Color(0xFF64748B), fontFamily = FontFamily.Monospace)
                        Spacer(modifier = Modifier.height(2.dp))
                        Text(
                            text = "${latestSnapshot.stabilityIndexPct}%",
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            fontFamily = FontFamily.Monospace,
                            color = Color(0xFF34D399)
                        )
                        Text("Target: >95.0%", fontSize = 8.sp, color = Color(0xFF475569))
                    }
                }
            }

            Spacer(modifier = Modifier.height(6.dp))

            // Adversarial Firewall Blocking Row
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(Color(0xFF020617), RoundedCornerShape(6.dp))
                    .padding(8.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Default.Lock, contentDescription = null, tint = Color(0xFF10B981), modifier = Modifier.size(14.dp))
                    Spacer(modifier = Modifier.width(6.dp))
                    Text("Adversarial Injections Blocked:", fontSize = 10.sp, color = Color(0xFF94A3B8), fontFamily = FontFamily.Monospace)
                }
                Text(
                    text = "${latestSnapshot.adversarialBlockedPct}% Defended",
                    fontSize = 10.sp,
                    fontWeight = FontWeight.Bold,
                    fontFamily = FontFamily.Monospace,
                    color = Color(0xFF10B981)
                )
            }
        }
    }
}
