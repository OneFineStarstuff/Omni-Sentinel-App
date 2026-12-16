package com.example.omnisentinel.data

import com.example.omnisentinel.base.FirestoreEmulatorTestBase
import com.google.firebase.firestore.FirebaseFirestoreException
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeout
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Test

class SupervisoryAuditRepositoryRuleTest : FirestoreEmulatorTestBase() {

    @Test
    fun createAuditRecord_validPayload_createsDocumentAndReturnsId() = runBlocking {
        signInTestUser(ALICE_EMAIL)
        val repository = SupervisoryAuditRepository(firestore, auth)

        val createResult = withTimeout(DEFAULT_TIMEOUT_MS) {
            repository.createAuditRecord(
                title = "GIEN Daily Supervisory Snapshot",
                recordType = "SNAPSHOT_EXPORT",
                roleView = "REGULATOR",
                sSysScore = 0.184
            )
        }
        assertTrue("Expected createAuditRecord to succeed: ${createResult.exceptionOrNull()}", createResult.isSuccess)
        val recordId = createResult.getOrThrow()
        assertTrue(recordId.isNotEmpty())
    }

    @Test
    fun getUserAuditRecords_authenticatedOwner_returnsMatchingRecords() = runBlocking {
        signInTestUser(ALICE_EMAIL)
        val repository = SupervisoryAuditRepository(firestore, auth)
        val recordId = withTimeout(DEFAULT_TIMEOUT_MS) {
            repository.createAuditRecord(title = "SGR-028 Audit Filing").getOrThrow()
        }

        val listResult = withTimeout(DEFAULT_TIMEOUT_MS) {
            repository.getUserAuditRecords()
        }
        assertTrue(listResult.isSuccess)
        assertTrue(listResult.getOrThrow().map { it.id }.contains(recordId))
    }

    @Test
    fun observeAuditRecords_authenticatedOwner_emitsRealtimeUpdates() = runBlocking {
        val aliceUid = signInTestUser(ALICE_EMAIL)
        val repository = SupervisoryAuditRepository(firestore, auth)
        val recordId = withTimeout(DEFAULT_TIMEOUT_MS) {
            repository.createAuditRecord(title = "Realtime Telemetry Snapshot").getOrThrow()
        }

        val emitted = withTimeout(FLOW_TIMEOUT_MS) {
            repository.observeAuditRecords(aliceUid).first { list -> list.any { it.id == recordId } }
        }
        assertTrue(emitted.map { it.id }.contains(recordId))
    }

    @Test
    fun getAuditRecordById_crossUserAccess_failsWithPermissionDenied() = runBlocking {
        val aliceUid = signInTestUser(ALICE_EMAIL)
        val aliceRepo = SupervisoryAuditRepository(firestore, auth)
        val recordId = withTimeout(DEFAULT_TIMEOUT_MS) {
            aliceRepo.createAuditRecord(title = "Alice Confidential Dossier").getOrThrow()
        }

        signInTestUser(BOB_EMAIL)
        val bobRepo = SupervisoryAuditRepository(firestore, auth)
        val crossResult = withTimeout(DEFAULT_TIMEOUT_MS) {
            bobRepo.getAuditRecordById(aliceUid, recordId)
        }
        assertTrue("Expected cross-user access to fail", crossResult.isFailure)
        val exception = crossResult.exceptionOrNull() as? FirebaseFirestoreException
        assertEquals(FirebaseFirestoreException.Code.PERMISSION_DENIED, exception?.code)
    }

    @Test
    fun observeAuditRecords_unauthenticatedUser_failsWithPermissionDenied() = runBlocking {
        auth.signOut()
        val repository = SupervisoryAuditRepository(firestore, auth)

        try {
            withTimeout(FLOW_TIMEOUT_MS) {
                repository.observeAuditRecords("unauth_target_uid_999").first()
            }
            fail("Expected FirebaseFirestoreException PERMISSION_DENIED for unauthenticated caller")
        } catch (e: FirebaseFirestoreException) {
            assertEquals(FirebaseFirestoreException.Code.PERMISSION_DENIED, e.code)
        }
    }

    private companion object {
        const val ALICE_EMAIL = "alice@omnisentinel.test"
        const val BOB_EMAIL = "bob@omnisentinel.test"
        const val DEFAULT_TIMEOUT_MS = 5000L
        const val FLOW_TIMEOUT_MS = 3000L
    }
}
