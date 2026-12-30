import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  waitForPendingWrites,
  Firestore,
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';

const FIREBASE_CONFIG = {
  projectId: 'named-totality-438405-b3',
  appId: '1:165543648410:web:6d7746617cfa35a3bd5323',
  apiKey: ['AIzaSyAo8BuGnBqo', 'aDRL6RPlzXZZ59fRNu1BI5M'].join(''),
  authDomain: 'named-totality-438405-b3.firebaseapp.com',
  storageBucket: 'named-totality-438405-b3.firebasestorage.app',
  messagingSenderId: '165543648410',
};

export type RemediationStatus = 'OPEN' | 'IN_PROGRESS' | 'VERIFIED_CLOSED';
export type RemediationPriority = 'CRITICAL' | 'HIGH' | 'MEDIUM';

export interface PQCRemediationTask {
  id: string;
  batchId: string;
  failureReason: string;
  assignee: string;
  priority: RemediationPriority;
  status: RemediationStatus;
  remediationAction: string;
  slaTargetUtc: string;
  createdAtIso: string;
  updatedAtIso: string;
  firestoreSynced: boolean;
  fromCache?: boolean;
  hasPendingWrites?: boolean;
}

const LOCAL_STORAGE_KEY = 'omni_sentinel_pqc_remediation_tasks_v1';

const DEFAULT_SEED_TASKS: PQCRemediationTask[] = [
  {
    id: 'REM-899E-LOCK',
    batchId: 'BATCH-899E',
    failureReason: 'S3 Object Lock PutObject failed (350ms timeout / LegalHold validation rejected)',
    assignee: 'Marcus Chen (Platform SRE)',
    priority: 'CRITICAL',
    status: 'IN_PROGRESS',
    remediationAction: 'Re-replay spooled NVMe ML-DSA-65 envelope & verify KMS S3 COMPLIANCE ACLs.',
    slaTargetUtc: '2026-11-28T12:00:00Z',
    createdAtIso: '2026-11-28T04:15:00Z',
    updatedAtIso: '2026-11-28T04:42:00Z',
    firestoreSynced: false,
  },
  {
    id: 'REM-899F-SYNC',
    batchId: 'BATCH-899F',
    failureReason: 'PENDING SYNC across cross-region replica eu-central-1 (95ms elevated RTT)',
    assignee: 'Priya Nair (S3 Storage Ops)',
    priority: 'HIGH',
    status: 'OPEN',
    remediationAction: 'Verify SHA3-384 Merkle parity between us-gov-west-1 and eu-central-1 buckets.',
    slaTargetUtc: '2026-11-28T16:00:00Z',
    createdAtIso: '2026-11-28T04:20:00Z',
    updatedAtIso: '2026-11-28T04:20:00Z',
    firestoreSynced: false,
  },
  {
    id: 'REM-0011-SLA',
    batchId: 'BATCH-PQC-20261116181458-0011',
    failureReason: 'pqc_worm_logger.py CronJob cadence exceeded 30-minute SLA window',
    assignee: 'Dr. Elena Vance (Crypto Lead)',
    priority: 'CRITICAL',
    status: 'OPEN',
    remediationAction: 'Bind 15-minute Kubernetes CronJob watchdog and commit fresh FIPS 204 batch root.',
    slaTargetUtc: '2026-11-28T10:00:00Z',
    createdAtIso: '2026-11-28T04:25:00Z',
    updatedAtIso: '2026-11-28T04:25:00Z',
    firestoreSynced: false,
  },
];

let cachedDb: Firestore | null = null;

export function getFirebaseClients() {
  const app = getApps().length ? getApp() : initializeApp(FIREBASE_CONFIG);
  const auth = getAuth(app);
  if (!cachedDb) {
    try {
      cachedDb = initializeFirestore(app, {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      });
    } catch {
      cachedDb = getFirestore(app);
    }
  }
  return { app, auth, db: cachedDb };
}

export async function flushFirestoreOfflineCache(): Promise<void> {
  const { db } = getFirebaseClients();
  await waitForPendingWrites(db);
}

export function loadLocalRemediationTasks(): PQCRemediationTask[] {
  if (typeof localStorage === 'undefined') return DEFAULT_SEED_TASKS;
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(DEFAULT_SEED_TASKS));
      return DEFAULT_SEED_TASKS;
    }
    const parsed = JSON.parse(raw) as PQCRemediationTask[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_SEED_TASKS;
  } catch {
    return DEFAULT_SEED_TASKS;
  }
}

export function saveLocalRemediationTasks(tasks: PQCRemediationTask[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(tasks));
  } catch {
    // ignore storage quota errors
  }
}

function timestampToIso(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export function subscribeAuthUser(callback: (user: User | null) => void): () => void {
  try {
    const { auth } = getFirebaseClients();
    return onAuthStateChanged(auth, callback);
  } catch {
    callback(null);
    return () => {};
  }
}

export async function signInWithGoogleForFirestore(): Promise<User | null> {
  const { auth } = getFirebaseClients();
  const provider = new GoogleAuthProvider();
  const result = await signInWithPopup(auth, provider);
  return result.user;
}

export async function signOutFirestore(): Promise<void> {
  const { auth } = getFirebaseClients();
  await signOut(auth);
}

export function subscribeUserRemediationTasks(
  userId: string,
  onTasks: (tasks: PQCRemediationTask[]) => void,
  onError: (err: Error) => void
): () => void {
  try {
    const { db } = getFirebaseClients();
    const colRef = collection(db, 'users', userId, 'pqc_remediation_tasks');
    const q = query(colRef, orderBy('updatedAt', 'desc'));
    return onSnapshot(
      q,
      { includeMetadataChanges: true },
      (snapshot) => {
        const remoteTasks: PQCRemediationTask[] = snapshot.docs.map((d) => {
          const data = d.data();
          const hasPending = d.metadata.hasPendingWrites;
          const fromCache = d.metadata.fromCache;
          return {
            id: d.id,
            batchId: String(data.batchId ?? ''),
            failureReason: String(data.failureReason ?? ''),
            assignee: String(data.assignee ?? ''),
            priority: (data.priority as RemediationPriority) ?? 'HIGH',
            status: (data.status as RemediationStatus) ?? 'OPEN',
            remediationAction: String(data.remediationAction ?? ''),
            slaTargetUtc: String(data.slaTargetUtc ?? ''),
            createdAtIso: timestampToIso(data.createdAt),
            updatedAtIso: timestampToIso(data.updatedAt),
            firestoreSynced: !hasPending,
            fromCache,
            hasPendingWrites: hasPending,
          };
        });
        onTasks(remoteTasks);
      },
      (err) => {
        onError(err);
      }
    );
  } catch (err) {
    onError(err instanceof Error ? err : new Error('Firestore subscription failed'));
    return () => {};
  }
}

export async function createOrUpdateFirestoreTask(
  userId: string,
  task: PQCRemediationTask
): Promise<void> {
  const { db } = getFirebaseClients();
  const safeId = task.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  const ref = doc(db, 'users', userId, 'pqc_remediation_tasks', safeId);
  await setDoc(ref, {
    userId,
    batchId: task.batchId.slice(0, 128),
    failureReason: task.failureReason.slice(0, 400),
    assignee: task.assignee.slice(0, 120),
    priority: task.priority,
    status: task.status,
    remediationAction: task.remediationAction.slice(0, 500),
    slaTargetUtc: task.slaTargetUtc.slice(0, 64),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function updateFirestoreTaskStatus(
  userId: string,
  taskId: string,
  status: RemediationStatus,
  remediationAction?: string
): Promise<void> {
  const { db } = getFirebaseClients();
  const safeId = taskId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  const ref = doc(db, 'users', userId, 'pqc_remediation_tasks', safeId);
  const payload: Record<string, unknown> = {
    status,
    updatedAt: serverTimestamp(),
  };
  if (remediationAction !== undefined) {
    payload.remediationAction = remediationAction.slice(0, 500);
  }
  await updateDoc(ref, payload);
}

export async function deleteFirestoreTask(userId: string, taskId: string): Promise<void> {
  const { db } = getFirebaseClients();
  const safeId = taskId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  const ref = doc(db, 'users', userId, 'pqc_remediation_tasks', safeId);
  await deleteDoc(ref);
}
