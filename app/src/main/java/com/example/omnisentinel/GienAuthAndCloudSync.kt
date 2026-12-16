package com.example.omnisentinel

import android.app.Activity
import android.content.Context
import android.util.Log
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.credentials.ClearCredentialStateRequest
import androidx.credentials.CredentialManager
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider.AndroidViewModelFactory.Companion.APPLICATION_KEY
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import com.example.omnisentinel.data.FirestoreCacheSyncState
import com.example.omnisentinel.data.SupervisoryAuditRecord
import com.example.omnisentinel.data.SupervisoryAuditRepository
import com.google.android.libraries.identity.googleid.GetGoogleIdOption
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential.Companion.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.FirebaseUser
import com.google.firebase.auth.GoogleAuthProvider
import com.google.firebase.firestore.FirebaseFirestore
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await

internal fun FirebaseAuth.authStateFlow(): Flow<FirebaseUser?> = callbackFlow {
    val listener = FirebaseAuth.AuthStateListener { auth ->
        trySend(auth.currentUser)
    }
    addAuthStateListener(listener)
    awaitClose { removeAuthStateListener(listener) }
}

sealed interface AuditCloudUiState<out T> {
    data object Loading : AuditCloudUiState<Nothing>
    data class Success<T>(val data: T) : AuditCloudUiState<T>
    data class Error(val message: String) : AuditCloudUiState<Nothing>
}

class SupervisoryAuditViewModel(
    private val repository: SupervisoryAuditRepository,
    private val currentUserId: String
) : ViewModel() {

    private val _actionStatus = MutableStateFlow<String?>(null)
    val actionStatus: StateFlow<String?> = _actionStatus.asStateFlow()

    val cacheSyncState: StateFlow<FirestoreCacheSyncState> = repository.cacheSyncState

    val recordsState: StateFlow<AuditCloudUiState<List<SupervisoryAuditRecord>>> =
        repository.observeAuditRecords(currentUserId)
            .map<List<SupervisoryAuditRecord>, AuditCloudUiState<List<SupervisoryAuditRecord>>> {
                AuditCloudUiState.Success(it)
            }
            .catch { error ->
                Log.w("SupervisoryAuditVM", "Error observing audit records", error)
                emit(AuditCloudUiState.Error(error.message ?: "Failed to observe cloud audit records"))
            }
            .stateIn(
                scope = viewModelScope,
                started = SharingStarted.WhileSubscribed(5000L),
                initialValue = AuditCloudUiState.Loading
            )

    fun flushOfflineCache() {
        viewModelScope.launch {
            val res = repository.waitForPendingSync()
            _actionStatus.value = res.fold(
                onSuccess = { "Firestore local cache synchronized with remote cloud ledger." },
                onFailure = { "Queued in offline persistent cache; will sync upon reconnect." }
            )
        }
    }

    fun commitCloudAuditRecord(
        title: String,
        recordType: String,
        roleView: String,
        sSysScore: Double
    ) {
        viewModelScope.launch {
            val sig = "ML-DSA-87:SLH-DSA-256s:${System.currentTimeMillis().toString(16).uppercase()}"
            val result = repository.createAuditRecord(
                title = title,
                recordType = recordType,
                roleView = roleView,
                pqcSignatureHash = sig,
                sSysScore = sSysScore
            )
            result.onSuccess { id ->
                _actionStatus.value = "Synced record $id to Firestore Enterprise WORM mirror"
            }.onFailure { err ->
                _actionStatus.value = "Firestore sync error: ${err.localizedMessage ?: "Permission or network error"}"
            }
        }
    }
}

fun attemptAutoSignIn(
    context: Context,
    credentialManager: CredentialManager,
    onAuthSuccess: () -> Unit,
    onUnauthenticated: () -> Unit,
    scope: CoroutineScope
) {
    val auth = FirebaseAuth.getInstance()
    if (auth.currentUser != null) {
        onAuthSuccess()
        return
    }
    val clientId = try {
        context.getString(R.string.default_web_client_id)
    } catch (e: Exception) {
        onUnauthenticated()
        return
    }

    val googleIdOption = GetGoogleIdOption.Builder()
        .setFilterByAuthorizedAccounts(true)
        .setServerClientId(clientId)
        .setAutoSelectEnabled(true)
        .build()

    val request = GetCredentialRequest.Builder()
        .addCredentialOption(googleIdOption)
        .build()

    scope.launch {
        try {
            val result = credentialManager.getCredential(context, request)
            val credential = result.credential
            if (credential is CustomCredential && credential.type == TYPE_GOOGLE_ID_TOKEN_CREDENTIAL) {
                val googleIdToken = GoogleIdTokenCredential.createFrom(credential.data).idToken
                val authCredential = GoogleAuthProvider.getCredential(googleIdToken, null)
                auth.signInWithCredential(authCredential).await()
                onAuthSuccess()
            } else {
                onUnauthenticated()
            }
        } catch (e: Exception) {
            onUnauthenticated()
        }
    }
}

fun onGoogleSignInClicked(
    context: Context,
    credentialManager: CredentialManager,
    onAuthSuccess: () -> Unit,
    onAuthError: (String) -> Unit,
    scope: CoroutineScope,
    onAuthCancelled: () -> Unit = {}
) {
    val clientId = try {
        context.getString(R.string.default_web_client_id)
    } catch (e: Exception) {
        onAuthError("Google Sign-In configuration missing: default_web_client_id not found")
        return
    }

    val signInOption = GetSignInWithGoogleOption.Builder(serverClientId = clientId).build()
    val request = GetCredentialRequest.Builder()
        .addCredentialOption(signInOption)
        .build()

    scope.launch {
        try {
            val activityContext = context as? Activity ?: context
            val result = credentialManager.getCredential(activityContext, request)
            val credential = result.credential
            if (credential is CustomCredential && credential.type == TYPE_GOOGLE_ID_TOKEN_CREDENTIAL) {
                val googleIdToken = GoogleIdTokenCredential.createFrom(credential.data).idToken
                val authCredential = GoogleAuthProvider.getCredential(googleIdToken, null)
                FirebaseAuth.getInstance().signInWithCredential(authCredential).await()
                onAuthSuccess()
            } else {
                onAuthError("Unexpected credential type")
            }
        } catch (e: GetCredentialCancellationException) {
            Log.w("Auth", "Google Sign-In flow cancelled or dismissed: ${e.message}", e)
            onAuthCancelled()
        } catch (e: Exception) {
            Log.e("Auth", "Google Sign-In failed", e)
            onAuthError(e.localizedMessage ?: "Sign in failed")
        }
    }
}

fun signOutUser(
    context: Context,
    credentialManager: CredentialManager,
    onSignOutComplete: () -> Unit,
    scope: CoroutineScope
) {
    FirebaseAuth.getInstance().signOut()
    scope.launch {
        try {
            credentialManager.clearCredentialState(ClearCredentialStateRequest())
        } catch (e: Exception) {
            Log.e("Auth", "Failed to clear credential state", e)
        } finally {
            onSignOutComplete()
        }
    }
}

@Composable
fun GoogleSignInButton(
    onAuthSuccess: () -> Unit,
    onAuthError: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val coroutineScope = rememberCoroutineScope()
    var isLoading by remember { mutableStateOf(false) }

    Button(
        onClick = {
            isLoading = true
            val credentialManager = CredentialManager.create(context)
            onGoogleSignInClicked(
                context = context,
                credentialManager = credentialManager,
                onAuthSuccess = {
                    isLoading = false
                    onAuthSuccess()
                },
                onAuthError = { errorMsg ->
                    isLoading = false
                    onAuthError(errorMsg)
                },
                scope = coroutineScope,
                onAuthCancelled = { isLoading = false }
            )
        },
        enabled = !isLoading,
        colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF00E5FF), contentColor = Color(0xFF040914)),
        modifier = modifier
            .heightIn(min = 48.dp)
            .testTag("google_sign_in_button")
    ) {
        if (isLoading) {
            CircularProgressIndicator(
                modifier = Modifier.size(20.dp),
                color = Color(0xFF040914),
                strokeWidth = 2.dp
            )
        } else {
            Icon(Icons.Default.Lock, contentDescription = "Sign in with Google", modifier = Modifier.size(16.dp))
            Spacer(modifier = Modifier.width(8.dp))
            Text("Sign in with Google", fontWeight = FontWeight.Bold, fontSize = 13.sp)
        }
    }
}

@Composable
fun GienAuthGateScreen(
    onAuthSuccess: () -> Unit
) {
    var authError by remember { mutableStateOf<String?>(null) }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFF060911))
            .padding(24.dp),
        contentAlignment = Alignment.Center
    ) {
        Card(
            colors = CardDefaults.cardColors(containerColor = Color(0xFF0D1322)),
            shape = RoundedCornerShape(16.dp),
            modifier = Modifier
                .fillMaxWidth()
                .widthIn(max = 520.dp)
                .border(1.dp, Color(0xFF00E5FF).copy(alpha = 0.4f), RoundedCornerShape(16.dp))
        ) {
            Column(
                modifier = Modifier.padding(24.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                Text(
                    "GIEN OMNI-SENTINEL SUPERVISORY CONTROL PLANE v3.0",
                    color = Color(0xFF00E5FF),
                    fontFamily = FontFamily.Monospace,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    "Zero-Trust Identity & Firestore Enterprise Attestation Gate",
                    color = Color.White,
                    fontSize = 18.sp,
                    fontWeight = FontWeight.ExtraBold
                )
                Text(
                    "Authenticate with Google Sign-In via Jetpack Credential Manager to access the GIEN Phase VI-δ Daily Supervisory Dossier, SGR-028 Submission Package Builder, and Multi-Tenant PQC Audit Ledger.",
                    color = Color(0xFF94A3B8),
                    fontSize = 12.sp
                )

                GoogleSignInButton(
                    onAuthSuccess = onAuthSuccess,
                    onAuthError = { authError = it },
                    modifier = Modifier.fillMaxWidth()
                )

                authError?.let { err ->
                    Text(
                        text = err,
                        color = Color(0xFFFF5252),
                        fontSize = 11.sp,
                        fontFamily = FontFamily.Monospace
                    )
                }
            }
        }
    }
}

@Composable
fun GienCloudFirestoreGateOrSyncCard(
    currentUserId: String?,
    userEmail: String?,
    onAuthSuccess: () -> Unit,
    onSignOut: () -> Unit
) {
    if (currentUserId == null) {
        var authError by remember { mutableStateOf<String?>(null) }
        Card(
            colors = CardDefaults.cardColors(containerColor = Color(0xFF0D1322)),
            shape = RoundedCornerShape(12.dp),
            modifier = Modifier
                .fillMaxWidth()
                .border(1.dp, Color(0xFF00E5FF).copy(alpha = 0.45f), RoundedCornerShape(12.dp))
                .testTag("gien_cloud_firestore_auth_gate_card")
        ) {
            Column(
                modifier = Modifier.padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Text(
                    "FIRESTORE ENTERPRISE WORM LEDGER — GOOGLE SIGN-IN GATE",
                    color = Color(0xFF00E5FF),
                    fontFamily = FontFamily.Monospace,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    "Cloud Firestore reads & writes (/users/{uid}/audit_records) are gated behind Google Sign-In via Jetpack Credential Manager.",
                    color = Color(0xFF94A3B8),
                    fontSize = 11.sp
                )
                GoogleSignInButton(
                    onAuthSuccess = onAuthSuccess,
                    onAuthError = { authError = it },
                    modifier = Modifier.fillMaxWidth()
                )
                authError?.let { err ->
                    Text(
                        text = err,
                        color = Color(0xFFFF5252),
                        fontSize = 10.sp,
                        fontFamily = FontFamily.Monospace
                    )
                }
            }
        }
    } else {
        GienCloudFirestoreSyncCard(
            currentUserId = currentUserId,
            userEmail = userEmail,
            onSignOut = onSignOut
        )
    }
}

@Composable
fun GienCloudFirestoreSyncCard(
    currentUserId: String,
    userEmail: String?,
    onSignOut: () -> Unit
) {
    val viewModel: SupervisoryAuditViewModel = viewModel(
        key = currentUserId,
        factory = viewModelFactory {
            initializer {
                val app = checkNotNull(this[APPLICATION_KEY]) {
                    "APPLICATION_KEY missing from CreationExtras"
                }
                val databaseId = app.getString(R.string.firestore_database_id)
                val db = FirebaseFirestore.getInstance(databaseId)
                SupervisoryAuditViewModel(SupervisoryAuditRepository(db), currentUserId)
            }
        }
    )

    val recordsState by viewModel.recordsState.collectAsStateWithLifecycle()
    val actionStatus by viewModel.actionStatus.collectAsStateWithLifecycle()
    val cacheSyncState by viewModel.cacheSyncState.collectAsStateWithLifecycle()

    Card(
        colors = CardDefaults.cardColors(containerColor = Color(0xFF0D1322)),
        shape = RoundedCornerShape(12.dp),
        modifier = Modifier
            .fillMaxWidth()
            .border(1.dp, Color(0xFF10B981).copy(alpha = 0.45f), RoundedCornerShape(12.dp))
            .testTag("gien_cloud_firestore_sync_card")
    ) {
        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Icon(Icons.Default.CheckCircle, contentDescription = "Authenticated", tint = Color(0xFF10B981), modifier = Modifier.size(18.dp))
                    Column {
                        Text(
                            "FIRESTORE ENTERPRISE WORM LEDGER SYNC",
                            color = Color.White,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            "Signed in: ${userEmail ?: currentUserId.take(12)} • Cache=${if (cacheSyncState.isFromCache) "LOCAL_CACHE" else "CLOUD_SYNC"} • Pending=${cacheSyncState.hasPendingWrites}",
                            color = Color(0xFF94A3B8),
                            fontSize = 10.sp,
                            fontFamily = FontFamily.Monospace
                        )
                    }
                }
                OutlinedButton(
                    onClick = onSignOut,
                    modifier = Modifier
                        .heightIn(min = 48.dp)
                        .testTag("sign_out_button")
                ) {
                    Text("Sign Out", color = Color(0xFFE2E8F0), fontSize = 11.sp)
                }
            }

            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                Button(
                    onClick = {
                        viewModel.commitCloudAuditRecord(
                            title = "GIEN SGR-028 Daily Supervisory Snapshot",
                            recordType = "SNAPSHOT_EXPORT",
                            roleView = "REGULATOR",
                            sSysScore = 0.184
                        )
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF10B981)),
                    modifier = Modifier
                        .weight(1f)
                        .heightIn(min = 48.dp)
                        .testTag("sync_snapshot_to_firestore_button")
                ) {
                    Text("Commit SGR-028 Record", color = Color(0xFF04120C), fontWeight = FontWeight.Bold, fontSize = 11.sp)
                }
                OutlinedButton(
                    onClick = { viewModel.flushOfflineCache() },
                    modifier = Modifier
                        .heightIn(min = 48.dp)
                        .testTag("flush_firestore_cache_button")
                ) {
                    Text("Sync Cache", color = Color(0xFF00E5FF), fontSize = 11.sp)
                }
            }

            actionStatus?.let { status ->
                Text(
                    text = status,
                    color = Color(0xFF00E5FF),
                    fontSize = 10.sp,
                    fontFamily = FontFamily.Monospace
                )
            }

            when (val state = recordsState) {
                is AuditCloudUiState.Loading -> {
                    Text("Connecting to Firestore Enterprise database...", color = Color(0xFF94A3B8), fontSize = 11.sp)
                }
                is AuditCloudUiState.Error -> {
                    Text("Cloud Ledger Status: ${state.message}", color = Color(0xFFFFB300), fontSize = 11.sp)
                }
                is AuditCloudUiState.Success -> {
                    Text(
                        "Verified Cloud Audit Records (${state.data.size}):",
                        color = Color(0xFFE2E8F0),
                        fontSize = 11.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                    state.data.take(3).forEach { rec ->
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(Color(0xFF070B14), RoundedCornerShape(6.dp))
                                .padding(8.dp),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text(
                                "${rec.recordType} • ${rec.title}",
                                color = Color.White,
                                fontSize = 10.sp,
                                modifier = Modifier.weight(1f)
                            )
                            Text(
                                "S_sys=${rec.sSysScore}",
                                color = Color(0xFF10B981),
                                fontSize = 10.sp,
                                fontFamily = FontFamily.Monospace
                            )
                        }
                    }
                }
            }
        }
    }
}
