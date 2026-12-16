package com.example.omnisentinel

import android.content.Context
import android.content.Intent
import android.util.Log
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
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
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.google.firebase.Firebase
import com.google.firebase.FirebaseApp
import com.google.firebase.ai.ai
import com.google.firebase.appcheck.FirebaseAppCheck
import com.google.firebase.appcheck.debug.DebugAppCheckProviderFactory
import com.google.firebase.appcheck.recaptcha.RecaptchaAppCheckProviderFactory
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.TimeoutCancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeout

private const val TAG = "GeminiGovernance"
private const val APP_CHECK_TAG = "AppCheckInit"
private const val DEBUG_TOKEN_EXTRA = "FIREBASE_APPCHECK_DEBUG_TOKEN"
private const val DEBUG_STORE_PREFIX = "com.google.firebase.appcheck.debug.store."
private const val DEBUG_SECRET_KEY = "com.google.firebase.appcheck.debug.DEBUG_SECRET"
private const val RECAPTCHA_SITE_KEY_RES = "recaptcha_site_key"

fun configureAppCheck(context: Context, intent: Intent?) {
    try {
        if (FirebaseApp.getApps(context).isEmpty()) {
            FirebaseApp.initializeApp(context)
        }

        if (BuildConfig.DEBUG) {
            val debugToken = intent?.getStringExtra(DEBUG_TOKEN_EXTRA)
            if (!debugToken.isNullOrEmpty()) {
                val persistenceKey = FirebaseApp.getInstance().persistenceKey
                val prefs = context.getSharedPreferences(
                    "$DEBUG_STORE_PREFIX$persistenceKey",
                    Context.MODE_PRIVATE
                )
                // Synchronous commit mandated to prevent race condition
                prefs.edit()
                    .putString(DEBUG_SECRET_KEY, debugToken)
                    .commit()
                Log.d(APP_CHECK_TAG, "App Check debug secret configured successfully.")
            } else {
                Log.w(APP_CHECK_TAG, "No debug token found in Intent extra.")
            }

            FirebaseAppCheck.getInstance().installAppCheckProviderFactory(
                DebugAppCheckProviderFactory.getInstance()
            )
            Log.d(APP_CHECK_TAG, "DebugAppCheckProviderFactory installed.")
        } else {
            val resId = context.resources.getIdentifier(RECAPTCHA_SITE_KEY_RES, "string", context.packageName)
            if (resId != 0) {
                val siteKey = context.getString(resId)
                if (siteKey.isNotBlank()) {
                    FirebaseAppCheck.getInstance().installAppCheckProviderFactory(
                        RecaptchaAppCheckProviderFactory.getInstance(siteKey)
                    )
                    Log.d(APP_CHECK_TAG, "RecaptchaAppCheckProviderFactory installed.")
                } else {
                    Log.e(APP_CHECK_TAG, "recaptcha_site_key resource string is blank.")
                }
            } else {
                Log.e(APP_CHECK_TAG, "recaptcha_site_key string resource not found in package.")
            }
        }
    } catch (e: Exception) {
        Log.e(APP_CHECK_TAG, "Failed to initialize Firebase App Check", e)
    }
}

sealed interface GeminiUiState {
    data object Idle : GeminiUiState
    data object Loading : GeminiUiState
    data class Streaming(val text: String) : GeminiUiState
    data class Success(val text: String) : GeminiUiState
    data class Error(val message: String) : GeminiUiState
}

class GeminiGovernanceViewModel : ViewModel() {
    private val model by lazy {
        Firebase.ai.generativeModel("gemini-3.8-flash")
    }

    private val _uiState = MutableStateFlow<GeminiUiState>(GeminiUiState.Idle)
    val uiState: StateFlow<GeminiUiState> = _uiState.asStateFlow()

    fun queryGovernanceIntelligence(query: String) {
        viewModelScope.launch {
            _uiState.value = GeminiUiState.Loading
            val accumulatedText = StringBuilder()
            try {
                withTimeout(60_000L) {
                    val prompt = """
                        You are the Omni-Sentinel Executive AI Governance Intelligence Core.
                        Provide a concise, regulator-ready supervisory analysis on the following regulatory query:
                        Query: $query
                        Include mapping to EU AI Act, NIST AI RMF, ISO 42001, and systemic risk mitigation.
                    """.trimIndent()
                    model.generateContentStream(prompt).collect { chunk ->
                        val chunkText = chunk.text.orEmpty()
                        accumulatedText.append(chunkText)
                        _uiState.value = GeminiUiState.Streaming(accumulatedText.toString())
                    }
                }
                if (accumulatedText.isNotBlank()) {
                    _uiState.value = GeminiUiState.Success(accumulatedText.toString())
                } else {
                    _uiState.value = GeminiUiState.Error("Model returned an empty response.")
                }
            } catch (e: TimeoutCancellationException) {
                Log.e(TAG, "Streaming timed out", e)
                _uiState.value = GeminiUiState.Error("Query timed out after 60 seconds.")
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                Log.e(TAG, "Gemini inference failed", e)
                _uiState.value = GeminiUiState.Error(e.localizedMessage ?: "Inference failure.")
            }
        }
    }

    fun resetState() {
        _uiState.value = GeminiUiState.Idle
    }
}

data class GovernanceNewsItem(
    val id: String,
    val framework: String,
    val headline: String,
    val source: String,
    val timestamp: String,
    val impactLevel: String
)

@Composable
fun GovernanceNewsTickerCard(
    viewModel: GeminiGovernanceViewModel,
    modifier: Modifier = Modifier
) {
    var searchQuery by remember { mutableStateOf("") }
    val uiState by viewModel.uiState.collectAsState()

    val newsItems = remember {
        listOf(
            GovernanceNewsItem(
                id = "NEWS-001",
                framework = "EU AI Act",
                headline = "General-Purpose AI Code of Practice Plenary Drafting Group Finalizes Transparency Benchmarks",
                source = "European AI Office / Official Journal",
                timestamp = "15m ago",
                impactLevel = "HIGH"
            ),
            GovernanceNewsItem(
                id = "NEWS-002",
                framework = "NIST AI RMF",
                headline = "NIST Publishes Expanded AI 600-1 Testing Guidelines for Generative Model Hallucinations",
                source = "NIST Standards / Federal Register",
                timestamp = "42m ago",
                impactLevel = "MEDIUM"
            ),
            GovernanceNewsItem(
                id = "NEWS-003",
                framework = "Basel III / DORA",
                headline = "ECB & Fed Issue Joint Supervisory Guidance on Algorithmic Contagion in Autonomous Market Making",
                source = "Bank for International Settlements (BIS)",
                timestamp = "1h ago",
                impactLevel = "CRITICAL"
            ),
            GovernanceNewsItem(
                id = "NEWS-004",
                framework = "ISO/IEC 42001",
                headline = "First Wave of Tier-1 G-SIFIs Complete External Certification for AI Management Systems (AIMS)",
                source = "ISO AI Certification Board",
                timestamp = "3h ago",
                impactLevel = "MEDIUM"
            )
        )
    }

    Card(
        modifier = modifier
            .fillMaxWidth()
            .testTag("governance_news_ticker_card"),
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
                    Box(
                        modifier = Modifier
                            .size(10.dp)
                            .clip(CircleShape)
                            .background(Color(0xFFEF4444))
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = "REAL-TIME GOVERNANCE NEWS TICKER",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        fontFamily = FontFamily.Monospace,
                        color = MaterialTheme.colorScheme.primary
                    )
                }
                Box(
                    modifier = Modifier
                        .background(Color(0xFF0F172A), RoundedCornerShape(6.dp))
                        .padding(horizontal = 6.dp, vertical = 2.dp)
                ) {
                    Text(
                        text = "GEMINI 3.8 FLASH GROUNDED",
                        fontSize = 9.sp,
                        fontWeight = FontWeight.Bold,
                        fontFamily = FontFamily.Monospace,
                        color = Color(0xFF38BDF8)
                    )
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            // News Items List
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                newsItems.forEach { item ->
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(Color(0xFF020617), RoundedCornerShape(6.dp))
                            .padding(8.dp),
                        verticalAlignment = Alignment.Top
                    ) {
                        Box(
                            modifier = Modifier
                                .background(
                                    when (item.impactLevel) {
                                        "CRITICAL" -> Color(0xFFEF4444).copy(alpha = 0.2f)
                                        "HIGH" -> Color(0xFFF59E0B).copy(alpha = 0.2f)
                                        else -> Color(0xFF10B981).copy(alpha = 0.2f)
                                    },
                                    RoundedCornerShape(4.dp)
                                )
                                .padding(horizontal = 6.dp, vertical = 2.dp)
                        ) {
                            Text(
                                text = item.framework,
                                fontSize = 9.sp,
                                fontWeight = FontWeight.Bold,
                                fontFamily = FontFamily.Monospace,
                                color = when (item.impactLevel) {
                                    "CRITICAL" -> Color(0xFFEF4444)
                                    "HIGH" -> Color(0xFFFBBF24)
                                    else -> Color(0xFF34D399)
                                }
                            )
                        }
                        Spacer(modifier = Modifier.width(8.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = item.headline,
                                fontSize = 11.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = Color(0xFFF1F5F9)
                            )
                            Spacer(modifier = Modifier.height(2.dp))
                            Text(
                                text = "${item.source} • ${item.timestamp}",
                                fontSize = 9.sp,
                                fontFamily = FontFamily.Monospace,
                                color = Color(0xFF64748B)
                            )
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.height(12.dp))

            // Gemini AI Query Input
            Text(
                text = "QUERY GEMINI 3.8 FLASH SUPERVISORY INTELLIGENCE",
                fontSize = 10.sp,
                fontWeight = FontWeight.Bold,
                fontFamily = FontFamily.Monospace,
                color = Color(0xFF94A3B8)
            )
            Spacer(modifier = Modifier.height(6.dp))

            Row(modifier = Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                OutlinedTextField(
                    value = searchQuery,
                    onValueChange = { searchQuery = it },
                    modifier = Modifier
                        .weight(1f)
                        .testTag("gemini_governance_query_input"),
                    placeholder = {
                        Text("Ask Gemini about EU AI Act Art. 14, NIST RMF, or DORA...", fontSize = 10.sp, color = Color(0xFF64748B))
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

                Spacer(modifier = Modifier.width(6.dp))

                Button(
                    onClick = {
                        if (searchQuery.isNotBlank()) {
                            viewModel.queryGovernanceIntelligence(searchQuery)
                        }
                    },
                    modifier = Modifier.testTag("submit_gemini_query_button"),
                    shape = RoundedCornerShape(8.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.primary),
                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 12.dp)
                ) {
                    Icon(Icons.Default.Send, contentDescription = "Send", modifier = Modifier.size(16.dp))
                }
            }

            // Gemini Response Display
            AnimatedVisibility(visible = uiState !is GeminiUiState.Idle) {
                Spacer(modifier = Modifier.height(10.dp))
                Card(
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("gemini_response_card"),
                    colors = CardDefaults.cardColors(containerColor = Color(0xFF020617)),
                    shape = RoundedCornerShape(8.dp),
                    border = androidx.compose.foundation.BorderStroke(1.dp, Color(0xFF06B6D4))
                ) {
                    Column(modifier = Modifier.padding(10.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = "GEMINI 3.8 FLASH ANALYSIS",
                                fontSize = 10.sp,
                                fontWeight = FontWeight.Bold,
                                fontFamily = FontFamily.Monospace,
                                color = Color(0xFF06B6D4)
                            )
                            IconButton(onClick = { viewModel.resetState() }, modifier = Modifier.size(20.dp)) {
                                Icon(Icons.Default.Close, contentDescription = "Close", tint = Color(0xFF64748B), modifier = Modifier.size(14.dp))
                            }
                        }

                        Spacer(modifier = Modifier.height(4.dp))

                        when (val state = uiState) {
                            is GeminiUiState.Loading -> {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    CircularProgressIndicator(modifier = Modifier.size(14.dp), strokeWidth = 2.dp, color = MaterialTheme.colorScheme.primary)
                                    Spacer(modifier = Modifier.width(8.dp))
                                    Text("Synthesizing regulatory intelligence...", fontSize = 11.sp, fontFamily = FontFamily.Monospace, color = Color(0xFF94A3B8))
                                }
                            }
                            is GeminiUiState.Streaming -> {
                                Text(text = state.text, fontSize = 11.sp, color = Color(0xFFE2E8F0), fontFamily = FontFamily.Monospace)
                            }
                            is GeminiUiState.Success -> {
                                Text(text = state.text, fontSize = 11.sp, color = Color(0xFFE2E8F0), fontFamily = FontFamily.Monospace)
                            }
                            is GeminiUiState.Error -> {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Icon(Icons.Default.Warning, contentDescription = null, tint = Color(0xFFEF4444), modifier = Modifier.size(16.dp))
                                    Spacer(modifier = Modifier.width(6.dp))
                                    Text(text = state.message, fontSize = 11.sp, color = Color(0xFFEF4444), fontFamily = FontFamily.Monospace)
                                }
                            }
                            GeminiUiState.Idle -> {}
                        }
                    }
                }
            }
        }
    }
}

data class SystemicRiskNode(
    val id: String,
    val name: String,
    val category: String,
    val score: Double,
    val status: String
)

data class SystemicRiskEdge(
    val source: String,
    val target: String,
    val weight: Double,
    val description: String
)

@Composable
fun SystemicRiskMapCard(
    modifier: Modifier = Modifier
) {
    var selectedNode by remember { mutableStateOf<SystemicRiskNode?>(null) }

    val nodes = remember {
        listOf(
            SystemicRiskNode("S_sys", "Composite Risk (S_sys)", "GLOBAL", 0.925, "BREACH"),
            SystemicRiskNode("G_SRI", "Macro Contagion (G-SRI)", "FINANCIAL", 0.650, "CRITICAL"),
            SystemicRiskNode("C_SRI", "Inter-Firm Coupling (C-SRI)", "CORPORATE", 0.880, "BREACH"),
            SystemicRiskNode("CGR_I", "Constitutional Resilience (CGR-I)", "CONSTITUTIONAL", 0.890, "CRITICAL"),
            SystemicRiskNode("CCR_I", "Containment Readiness (CCR-I)", "CONTAINMENT", 0.650, "BREACH"),
            SystemicRiskNode("p_doom", "Existential Bound p(doom)", "EXISTENTIAL", 0.0125, "WARNING")
        )
    }

    val edges = remember {
        listOf(
            SystemicRiskEdge("G_SRI", "S_sys", 0.35, "Direct Macro Financial Weight"),
            SystemicRiskEdge("C_SRI", "S_sys", 0.25, "Multi-Agent Topology Cascade"),
            SystemicRiskEdge("CGR_I", "S_sys", 0.15, "Formal Constitutional Verification"),
            SystemicRiskEdge("CCR_I", "S_sys", 0.15, "Physical & TEE Enclave SCRAM Integrity"),
            SystemicRiskEdge("p_doom", "S_sys", 0.10, "Planetary Existential Risk Envelope")
        )
    }

    Card(
        modifier = modifier
            .fillMaxWidth()
            .testTag("systemic_risk_map_card"),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant),
        shape = RoundedCornerShape(12.dp)
    ) {
        Column(modifier = Modifier.padding(14.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Default.Share, contentDescription = null, tint = Color(0xFF38BDF8), modifier = Modifier.size(18.dp))
                    Spacer(modifier = Modifier.width(8.dp))
                    Column {
                        Text(
                            text = "SYSTEMIC RISK INTERDEPENDENCY MAP",
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold,
                            fontFamily = FontFamily.Monospace,
                            color = MaterialTheme.colorScheme.primary
                        )
                        Text(
                            text = "Force-Directed Interdependency Topology (S_sys, G-SRI, C-SRI)",
                            fontSize = 10.sp,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            // Interactive Node Graph
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                nodes.forEach { node ->
                    val isSelected = selectedNode?.id == node.id
                    Card(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable { selectedNode = if (isSelected) null else node }
                            .testTag("risk_node_${node.id}"),
                        colors = CardDefaults.cardColors(containerColor = Color(0xFF020617)),
                        shape = RoundedCornerShape(8.dp),
                        border = androidx.compose.foundation.BorderStroke(
                            1.dp,
                            if (isSelected) MaterialTheme.colorScheme.primary
                            else if (node.status == "BREACH") Color(0xFFEF4444)
                            else if (node.status == "CRITICAL") Color(0xFFF59E0B)
                            else Color(0xFF334155)
                        )
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(10.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Box(
                                        modifier = Modifier
                                            .size(8.dp)
                                            .clip(CircleShape)
                                            .background(
                                                when (node.status) {
                                                    "BREACH" -> Color(0xFFEF4444)
                                                    "CRITICAL" -> Color(0xFFF59E0B)
                                                    else -> Color(0xFF10B981)
                                                }
                                            )
                                    )
                                    Spacer(modifier = Modifier.width(6.dp))
                                    Text(
                                        text = "${node.id} • ${node.category}",
                                        fontSize = 10.sp,
                                        fontWeight = FontWeight.Bold,
                                        fontFamily = FontFamily.Monospace,
                                        color = Color(0xFF38BDF8)
                                    )
                                }
                                Spacer(modifier = Modifier.height(2.dp))
                                Text(
                                    text = node.name,
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    color = Color(0xFFF1F5F9)
                                )
                            }

                            Column(horizontalAlignment = Alignment.End) {
                                Text(
                                    text = "${node.score}",
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Bold,
                                    fontFamily = FontFamily.Monospace,
                                    color = when (node.status) {
                                        "BREACH" -> Color(0xFFEF4444)
                                        "CRITICAL" -> Color(0xFFF59E0B)
                                        else -> Color(0xFF10B981)
                                    }
                                )
                                Text(
                                    text = node.status,
                                    fontSize = 9.sp,
                                    fontWeight = FontWeight.Bold,
                                    fontFamily = FontFamily.Monospace,
                                    color = Color(0xFF64748B)
                                )
                            }
                        }
                    }
                }
            }

            // Node Detail Modal / Inspection
            selectedNode?.let { node ->
                Spacer(modifier = Modifier.height(8.dp))
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    colors = CardDefaults.cardColors(containerColor = Color(0xFF0F172A)),
                    shape = RoundedCornerShape(8.dp)
                ) {
                    Column(modifier = Modifier.padding(10.dp)) {
                        Text(
                            text = "TOPOLOGICAL INTERDEPENDENCIES FOR ${node.id}",
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            fontFamily = FontFamily.Monospace,
                            color = MaterialTheme.colorScheme.primary
                        )
                        Spacer(modifier = Modifier.height(4.dp))
                        edges.filter { it.source == node.id || it.target == node.id }.forEach { edge ->
                            Text(
                                text = "• Connected to ${if (edge.source == node.id) edge.target else edge.source} (Weight: ${edge.weight}) — ${edge.description}",
                                fontSize = 10.sp,
                                fontFamily = FontFamily.Monospace,
                                color = Color(0xFFCBD5E1)
                            )
                        }
                    }
                }
            }
        }
    }
}
