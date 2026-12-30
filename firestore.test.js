const {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} = require("@firebase/rules-unit-testing");
const { test, before, after, beforeEach } = require("node:test");
const fs = require("node:fs");

let testEnv;
const PROJECT_ID = process.env.GCP_PROJECT || "demo-no-project";
const ALICE_UID = "alice_123";
const BOB_UID = "bob_456";

const [emulatorHost, emulatorPortStr] = (
  process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8085"
).split(":");
const emulatorPort = parseInt(emulatorPortStr, 10);

before(async () => {
  const rules = fs.readFileSync("./firestore.rules", "utf8");
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules,
      host: emulatorHost,
      port: emulatorPort,
    },
  });
});

after(async () => {
  if (testEnv) {
    await testEnv.cleanup();
  }
});

beforeEach(async () => {
  if (testEnv) {
    await testEnv.clearFirestore();
  }
});

function buildValidPayload(userId = ALICE_UID) {
  const now = new Date(Date.now() - 1000);
  return {
    userId,
    title: "GIEN SGR-028 Daily Supervisory Snapshot",
    recordType: "SNAPSHOT_EXPORT",
    roleView: "REGULATOR",
    pqcSignatureHash:
      "ML-DSA-87:9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08",
    sSysScore: 0.184,
    createdAt: now,
    updatedAt: now,
  };
}

test("Unauthenticated user: cannot read or write audit records", async () => {
  const unauthDb = testEnv.unauthenticatedContext().firestore();
  await assertFails(
    unauthDb.collection("users").doc(ALICE_UID).collection("audit_records").get()
  );
  await assertFails(
    unauthDb
      .collection("users")
      .doc(ALICE_UID)
      .collection("audit_records")
      .doc("rec_1")
      .set(buildValidPayload(ALICE_UID))
  );
});

test("Authenticated owner: can create and read their own supervisory audit record", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const docRef = aliceDb
    .collection("users")
    .doc(ALICE_UID)
    .collection("audit_records")
    .doc("rec_valid_1");

  await assertSucceeds(docRef.set(buildValidPayload(ALICE_UID)));
  await assertSucceeds(docRef.get());
  await assertSucceeds(
    aliceDb
      .collection("users")
      .doc(ALICE_UID)
      .collection("audit_records")
      .where("userId", "==", ALICE_UID)
      .get()
  );
});

test("Authenticated user: cannot read or write another user's supervisory audit record", async () => {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await context
      .firestore()
      .collection("users")
      .doc(BOB_UID)
      .collection("audit_records")
      .doc("bob_rec_1")
      .set(buildValidPayload(BOB_UID));
  });

  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  await assertFails(
    aliceDb
      .collection("users")
      .doc(BOB_UID)
      .collection("audit_records")
      .doc("bob_rec_1")
      .get()
  );
  await assertFails(
    aliceDb
      .collection("users")
      .doc(BOB_UID)
      .collection("audit_records")
      .doc("bob_rec_2")
      .set(buildValidPayload(BOB_UID))
  );
});

test("Shadow update / ghost field injection is rejected", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const docRef = aliceDb
    .collection("users")
    .doc(ALICE_UID)
    .collection("audit_records")
    .doc("rec_ghost");

  await assertFails(
    docRef.set({
      ...buildValidPayload(ALICE_UID),
      isAdmin: true,
    })
  );
});

function buildValidWebhookLog(userId = ALICE_UID) {
  const now = new Date(Date.now() - 1000);
  return {
    userId,
    deliveryId: "WH-TEST-001",
    entryType: "DELIVERY",
    destinationKind: "SLACK",
    eventType: "G_SRI_THRESHOLD_EXCEEDED",
    deliveryStatus: "SPOOLED_OFFLINE",
    httpStatus: 0,
    hmacVerified: true,
    hmacMode: "KEYED_HMAC_SHA256",
    hmacSignaturePrefix: "sha256=abcdef0123456789",
    sha256BodyHash: "a".repeat(64),
    sha3384ProofHash: "b".repeat(96),
    signatureFips204: "mldsa87_testseal",
    nonce: "nonce-12345678",
    latencyMs: 14.5,
    requestPayloadJson: JSON.stringify({ event: "test", g_sri: 0.72 }),
    redactedHeadersJson: JSON.stringify({ "Content-Type": "application/json" }),
    timestampUtc: now.toISOString(),
    createdAt: now,
  };
}

test("Webhook audit logs: owner can create/read/list, updates are denied for immutability", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const ref = aliceDb
    .collection("users")
    .doc(ALICE_UID)
    .collection("webhook_audit_logs")
    .doc("wh_log_1");

  await assertSucceeds(ref.set(buildValidWebhookLog(ALICE_UID)));
  await assertSucceeds(ref.get());
  await assertSucceeds(
    aliceDb
      .collection("users")
      .doc(ALICE_UID)
      .collection("webhook_audit_logs")
      .where("userId", "==", ALICE_UID)
      .get()
  );
  await assertFails(ref.update({ deliveryStatus: "TAMPERED" }));
});

test("Webhook audit logs: unauthenticated and cross-user access denied, ghost fields rejected", async () => {
  const unauthDb = testEnv.unauthenticatedContext().firestore();
  await assertFails(
    unauthDb.collection("users").doc(ALICE_UID).collection("webhook_audit_logs").get()
  );

  await testEnv.withSecurityRulesDisabled(async (context) => {
    await context
      .firestore()
      .collection("users")
      .doc(BOB_UID)
      .collection("webhook_audit_logs")
      .doc("bob_wh_1")
      .set(buildValidWebhookLog(BOB_UID));
  });

  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  await assertFails(
    aliceDb.collection("users").doc(BOB_UID).collection("webhook_audit_logs").doc("bob_wh_1").get()
  );
  await assertFails(
    aliceDb
      .collection("users")
      .doc(ALICE_UID)
      .collection("webhook_audit_logs")
      .doc("wh_ghost")
      .set({ ...buildValidWebhookLog(ALICE_UID), signingSecret: "should-never-store" })
  );
});
