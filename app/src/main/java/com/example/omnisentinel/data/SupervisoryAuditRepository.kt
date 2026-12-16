package com.example.omnisentinel.data

import android.content.Context
import android.util.Log
import com.example.omnisentinel.R
import com.google.firebase.Timestamp
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.DocumentSnapshot
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.FirebaseFirestoreSettings
import com.google.firebase.firestore.MemoryCacheSettings
import com.google.firebase.firestore.MetadataChanges
import com.google.firebase.firestore.PersistentCacheSettings
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.tasks.await
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID

enum class OperationType(val value: String) {
    CREATE("create"),
    UPDATE("update"),
    DELETE("delete"),
    LIST("list"),
    GET("get"),
    WRITE("write"),
}

data class FirestoreCacheSyncState(
    val persistentCacheEnabled: Boolean = true,
    val isFromCache: Boolean = false,
    val hasPendingWrites: Boolean = false,
    val lastSyncedAtEpochMs: Long = 0L
)

fun handleFirestoreError(
    exception: Exception,
    operationType: OperationType,
    path: String?
): String {
    val auth = FirebaseAuth.getInstance()
    val currentUser = auth.currentUser

    val providerInfoList = currentUser?.providerData?.map { provider ->
        JSONObject().apply {
            put("providerId", provider.providerId)
            put("email", provider.email)
        }
    } ?: emptyList()

    val authInfoJson = JSONObject().apply {
        put("userId", currentUser?.uid)
        put("email", currentUser?.email)
        put("emailVerified", currentUser?.isEmailVerified)
        put("tenantId", currentUser?.tenantId)
        put("providerInfo", JSONArray(providerInfoList))
    }

    val errorInfoJson = JSONObject().apply {
        put("error", exception.message ?: exception.toString())
        put("operationType", operationType.value)
        put("path", path)
        put("authInfo", authInfoJson)
    }

    val jsonString = errorInfoJson.toString()
    Log.e("FirestoreError", "Firestore Error: $jsonString")
    return jsonString
}

data class SupervisoryAuditRecord(
    val id: String = "",
    val userId: String = "",
    val title: String = "",
    val recordType: String = "SNAPSHOT_EXPORT",
    val roleView: String = "REGULATOR",
    val pqcSignatureHash: String = "",
    val sSysScore: Double = 0.184,
    val isFromCache: Boolean = false,
    val hasPendingWrites: Boolean = false,
    val createdAt: Timestamp? = null,
    val updatedAt: Timestamp? = null
)

class SupervisoryAuditRepository(
    private val db: FirebaseFirestore,
    private val auth: FirebaseAuth = FirebaseAuth.getInstance()
) {
    constructor(context: Context) : this(
        FirebaseFirestore.getInstance(
            context.applicationContext.getString(R.string.firestore_database_id)
        )
    )

    val isPersistentCacheConfigured: Boolean

    init {
        isPersistentCacheConfigured = configurePersistentOfflineCache(db)
    }

    private fun requireUserId(): String {
        return auth.currentUser?.uid
            ?: throw IllegalStateException("User must be signed in with Google before accessing Firestore.")
    }

    suspend fun createAuditRecord(
        title: String,
        recordType: String = "SNAPSHOT_EXPORT",
        roleView: String = "REGULATOR",
        pqcSignatureHash: String = "ML-DSA-87:9f86d081884c7d659a2feaa0c55ad015",
        sSysScore: Double = 0.184
    ): Result<String> {
        val uid = try {
            requireUserId()
        } catch (e: Exception) {
            return Result.failure(e)
        }
        val recordId = "rec_${UUID.randomUUID().toString().replace("-", "").take(16)}"
        val path = "users/$uid/audit_records/$recordId"
        val payload = mapOf<String, Any>(
            "userId" to uid,
            "title" to title.take(200),
            "recordType" to recordType,
            "roleView" to roleView.take(64),
            "pqcSignatureHash" to pqcSignatureHash.take(256),
            "sSysScore" to sSysScore.coerceIn(0.0, 100.0),
            "createdAt" to FieldValue.serverTimestamp(),
            "updatedAt" to FieldValue.serverTimestamp()
        )

        return try {
            db.collection("users")
                .document(uid)
                .collection("audit_records")
                .document(recordId)
                .set(payload)
                .await()
            Result.success(recordId)
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, path)
            Result.failure(e)
        }
    }

    suspend fun getAuditRecordById(ownerUid: String, recordId: String): Result<SupervisoryAuditRecord> {
        val path = "users/$ownerUid/audit_records/$recordId"
        return try {
            val doc = db.collection("users")
                .document(ownerUid)
                .collection("audit_records")
                .document(recordId)
                .get()
                .await()
            val record = docToRecord(doc)
            if (record != null) {
                Result.success(record)
            } else {
                Result.failure(NoSuchElementException("Audit record $recordId not found"))
            }
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.GET, path)
            Result.failure(e)
        }
    }

    suspend fun getUserAuditRecords(): Result<List<SupervisoryAuditRecord>> {
        val uid = try {
            requireUserId()
        } catch (e: Exception) {
            return Result.failure(e)
        }
        val path = "users/$uid/audit_records"
        return try {
            val snapshot = db.collection("users")
                .document(uid)
                .collection("audit_records")
                .whereEqualTo("userId", uid)
                .get()
                .await()
            val list = snapshot.documents.mapNotNull { docToRecord(it) }
            Result.success(list)
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.LIST, path)
            Result.failure(e)
        }
    }

    private val _cacheSyncState = kotlinx.coroutines.flow.MutableStateFlow(
        FirestoreCacheSyncState(persistentCacheEnabled = true)
    )
    val cacheSyncState: kotlinx.coroutines.flow.StateFlow<FirestoreCacheSyncState> = _cacheSyncState

    suspend fun waitForPendingSync(): Result<Unit> {
        return try {
            db.waitForPendingWrites().await()
            _cacheSyncState.value = _cacheSyncState.value.copy(
                hasPendingWrites = false,
                isFromCache = false,
                lastSyncedAtEpochMs = System.currentTimeMillis()
            )
            Result.success(Unit)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun setNetworkEnabled(online: Boolean): Result<Unit> {
        return try {
            if (online) {
                db.enableNetwork().await()
                db.waitForPendingWrites().await()
                _cacheSyncState.value = _cacheSyncState.value.copy(
                    isFromCache = false,
                    hasPendingWrites = false,
                    lastSyncedAtEpochMs = System.currentTimeMillis()
                )
            } else {
                db.disableNetwork().await()
                _cacheSyncState.value = _cacheSyncState.value.copy(isFromCache = true)
            }
            Result.success(Unit)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    fun observeAuditRecords(userId: String): Flow<List<SupervisoryAuditRecord>> {
        val path = "users/$userId/audit_records"
        return callbackFlow {
            val registration = db.collection("users")
                .document(userId)
                .collection("audit_records")
                .whereEqualTo("userId", userId)
                .addSnapshotListener(MetadataChanges.INCLUDE) { querySnapshot, error ->
                    if (error != null) {
                        close(error)
                        return@addSnapshotListener
                    }
                    if (querySnapshot != null) {
                        val isCached = querySnapshot.metadata.isFromCache
                        val hasPending = querySnapshot.metadata.hasPendingWrites()
                        _cacheSyncState.value = FirestoreCacheSyncState(
                            persistentCacheEnabled = isPersistentCacheConfigured,
                            isFromCache = isCached,
                            hasPendingWrites = hasPending,
                            lastSyncedAtEpochMs = if (!isCached && !hasPending) System.currentTimeMillis() else _cacheSyncState.value.lastSyncedAtEpochMs
                        )
                        if (!isCached || querySnapshot.documents.isNotEmpty()) {
                            val records = querySnapshot.documents
                                .mapNotNull { docToRecord(it) }
                                .sortedByDescending { it.createdAt ?: Timestamp(0, 0) }
                            trySend(records)
                        }
                    }
                }
            awaitClose { registration.remove() }
        }.catch { error ->
            if (error is Exception) {
                handleFirestoreError(error, OperationType.LIST, path)
            }
            throw error
        }
    }

    private fun docToRecord(doc: DocumentSnapshot): SupervisoryAuditRecord? {
        if (!doc.exists()) return null
        val createdAt = doc.getTimestamp(
            "createdAt",
            DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
        )
        val updatedAt = doc.getTimestamp(
            "updatedAt",
            DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
        )
        return SupervisoryAuditRecord(
            id = doc.id,
            userId = doc.getString("userId") ?: "",
            title = doc.getString("title") ?: "",
            recordType = doc.getString("recordType") ?: "SNAPSHOT_EXPORT",
            roleView = doc.getString("roleView") ?: "REGULATOR",
            pqcSignatureHash = doc.getString("pqcSignatureHash") ?: "",
            sSysScore = doc.getDouble("sSysScore") ?: 0.184,
            isFromCache = doc.metadata.isFromCache,
            hasPendingWrites = doc.metadata.hasPendingWrites(),
            createdAt = createdAt,
            updatedAt = updatedAt
        )
    }

    companion object {
        const val OFFLINE_CACHE_SIZE_BYTES = 100L * 1024L * 1024L

        fun configurePersistentOfflineCache(firestore: FirebaseFirestore): Boolean {
            return try {
                val existingCache = firestore.firestoreSettings.cacheSettings
                if (existingCache is MemoryCacheSettings) {
                    // Respect explicit test-harness MemoryCacheSettings if already configured
                    return false
                }
                val persistentCache = PersistentCacheSettings.newBuilder()
                    .setSizeBytes(OFFLINE_CACHE_SIZE_BYTES)
                    .build()
                val settings = FirebaseFirestoreSettings.Builder()
                    .setLocalCacheSettings(persistentCache)
                    .build()
                firestore.firestoreSettings = settings
                true
            } catch (_: Exception) {
                // Firestore settings are immutable once first read/write occurs
                firestore.firestoreSettings.cacheSettings is PersistentCacheSettings
            }
        }
    }
}
