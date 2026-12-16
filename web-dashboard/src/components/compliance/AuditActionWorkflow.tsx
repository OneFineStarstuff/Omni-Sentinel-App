import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Cloud,
  CloudOff,
  LogIn,
  LogOut,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserCheck,
  Wrench,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { StatusBadge } from '../ui/StatusBadge';
import { useToast } from '../ui/Toast';
import {
  createOrUpdateFirestoreTask,
  deleteFirestoreTask,
  loadLocalRemediationTasks,
  PQCRemediationTask,
  RemediationPriority,
  RemediationStatus,
  saveLocalRemediationTasks,
  signInWithGoogleForFirestore,
  signOutFirestore,
  subscribeAuthUser,
  subscribeUserRemediationTasks,
  updateFirestoreTaskStatus,
} from '../../services/firestoreRemediationService';

export interface FailedBatchCandidate {
  batchId: string;
  status: string;
  s3Status: string;
  latency: number;
  signature: string;
}

interface AuditActionWorkflowProps {
  failedBatches: FailedBatchCandidate[];
  onInspectBatch?: (batchId: string) => void;
}

const ENGINEERS = [
  'Dr. Elena Vance (Crypto Lead)',
  'Marcus Chen (Platform SRE)',
  'Priya Nair (S3 Storage Ops)',
  'Alex Rivera (SecOps Watch)',
];

export const AuditActionWorkflow: React.FC<AuditActionWorkflowProps> = ({
  failedBatches,
  onInspectBatch,
}) => {
  const { showToast } = useToast();
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [tasks, setTasks] = useState<PQCRemediationTask[]>(() => loadLocalRemediationTasks());
  const [firestoreError, setFirestoreError] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  const [statusFilter, setStatusFilter] = useState<'ALL' | RemediationStatus>('ALL');
  const [selectedBatchId, setSelectedBatchId] = useState<string>(
    failedBatches[0]?.batchId ?? 'BATCH-899E'
  );
  const [assignee, setAssignee] = useState<string>(ENGINEERS[0]);
  const [priority, setPriority] = useState<RemediationPriority>('CRITICAL');
  const [remediationAction, setRemediationAction] = useState<string>(
    'Verify S3 Object Lock COMPLIANCE LegalHold header and re-commit ML-DSA-65 signed batch.'
  );
  const [slaTargetUtc, setSlaTargetUtc] = useState<string>('2026-11-28T18:00:00Z');

  useEffect(() => {
    const unsubAuth = subscribeAuthUser((user) => {
      setAuthUser(user);
      if (!user) {
        setTasks(loadLocalRemediationTasks());
      }
    });
    return unsubAuth;
  }, []);

  useEffect(() => {
    if (!authUser) return;
    setFirestoreError(null);
    const unsub = subscribeUserRemediationTasks(
      authUser.uid,
      (remoteTasks) => {
        if (remoteTasks.length > 0) {
          setTasks(remoteTasks);
          saveLocalRemediationTasks(remoteTasks);
        }
      },
      (err) => {
        setFirestoreError(err.message);
      }
    );
    return unsub;
  }, [authUser]);

  const syncLocalTasksToCloud = async (user: User) => {
    setIsSyncing(true);
    try {
      const localTasks = loadLocalRemediationTasks();
      for (const t of localTasks) {
        await createOrUpdateFirestoreTask(user.uid, t);
      }
      showToast(`Synchronized ${localTasks.length} remediation tasks with Cloud Firestore.`, {
        title: 'Firestore Sync Complete',
        variant: 'SUCCESS',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sync to Firestore';
      setFirestoreError(msg);
      showToast(msg, { title: 'Firestore Sync Error', variant: 'WARNING' });
    } finally {
      setIsSyncing(false);
    }
  };

  const handleGoogleSignIn = async () => {
    try {
      const user = await signInWithGoogleForFirestore();
      if (user) {
        await syncLocalTasksToCloud(user);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in cancelled or blocked';
      showToast(msg, { title: 'Google Sign-In', variant: 'WARNING' });
    }
  };

  const handleAssignTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBatchId.trim() || !remediationAction.trim()) return;

    const batchMeta = failedBatches.find((b) => b.batchId === selectedBatchId);
    const failureReason = batchMeta
      ? `${batchMeta.s3Status} (${batchMeta.signature}, latency ${batchMeta.latency}ms)`
      : `Manual PQC audit failure escalation for ${selectedBatchId}`;

    const nowIso = new Date().toISOString();
    const newTask: PQCRemediationTask = {
      id: `REM-${selectedBatchId.replace(/[^a-zA-Z0-9]/g, '').slice(-8)}-${Date.now()
        .toString()
        .slice(-4)}`,
      batchId: selectedBatchId,
      failureReason,
      assignee,
      priority,
      status: 'OPEN',
      remediationAction: remediationAction.trim(),
      slaTargetUtc,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
      firestoreSynced: Boolean(authUser),
    };

    const next = [newTask, ...tasks];
    setTasks(next);
    saveLocalRemediationTasks(next);

    if (authUser) {
      try {
        await createOrUpdateFirestoreTask(authUser.uid, newTask);
      } catch (err) {
        setFirestoreError(err instanceof Error ? err.message : 'Firestore write failed');
      }
    }

    showToast(`Assigned ${selectedBatchId} remediation to ${assignee}.`, {
      title: authUser ? 'Task Saved to Firestore' : 'Task Saved Locally (Queue)',
      variant: 'SUCCESS',
    });
  };

  const handleTransitionStatus = async (
    task: PQCRemediationTask,
    nextStatus: RemediationStatus
  ) => {
    const nowIso = new Date().toISOString();
    const updated = tasks.map((t) =>
      t.id === task.id
        ? { ...t, status: nextStatus, updatedAtIso: nowIso, firestoreSynced: Boolean(authUser) }
        : t
    );
    setTasks(updated);
    saveLocalRemediationTasks(updated);

    if (authUser) {
      try {
        await updateFirestoreTaskStatus(authUser.uid, task.id, nextStatus);
      } catch (err) {
        setFirestoreError(err instanceof Error ? err.message : 'Firestore update failed');
      }
    }

    showToast(`${task.batchId} status updated to ${nextStatus}.`, {
      title: 'Remediation Status Updated',
      variant: nextStatus === 'VERIFIED_CLOSED' ? 'SUCCESS' : 'INFO',
    });
  };

  const handleAutoCheckBatchStatus = async (task: PQCRemediationTask) => {
    const batch = failedBatches.find((b) => b.batchId === task.batchId);
    const isNowVerified = batch ? batch.status === 'VERIFIED' : false;
    const targetStatus: RemediationStatus = isNowVerified ? 'VERIFIED_CLOSED' : 'IN_PROGRESS';
    await handleTransitionStatus(task, targetStatus);
  };

  const handleDeleteTask = async (task: PQCRemediationTask) => {
    const updated = tasks.filter((t) => t.id !== task.id);
    setTasks(updated);
    saveLocalRemediationTasks(updated);

    if (authUser) {
      try {
        await deleteFirestoreTask(authUser.uid, task.id);
      } catch (err) {
        setFirestoreError(err instanceof Error ? err.message : 'Firestore delete failed');
      }
    }
  };

  const visibleTasks = useMemo(
    () => tasks.filter((t) => statusFilter === 'ALL' || t.status === statusFilter),
    [tasks, statusFilter]
  );

  const closedCount = tasks.filter((t) => t.status === 'VERIFIED_CLOSED').length;
  const openCount = tasks.filter((t) => t.status === 'OPEN').length;
  const inProgressCount = tasks.filter((t) => t.status === 'IN_PROGRESS').length;
  const completionPct = tasks.length ? Math.round((closedCount / tasks.length) * 100) : 100;

  return (
    <div
      data-testid="audit-action-workflow"
      className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5 font-mono"
    >
      {/* Header & Firestore Sync Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <Wrench className="w-5 h-5 text-cyan-400" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-cyan-300">
              Audit Action Workflow — PQC Failure Remediation &amp; Firestore Tracker
            </h2>
            <StatusBadge
              status={completionPct === 100 ? 'VERIFIED' : 'WARNING'}
              text={`${closedCount}/${tasks.length} VERIFIED CLOSED (${completionPct}%)`}
              size="sm"
            />
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Assign manual engineering remediation tasks directly to failed or pending WORM audit commits with automated lifecycle &amp; Cloud Firestore completion tracking.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {authUser ? (
            <>
              <span className="px-3 py-1.5 rounded-lg bg-emerald-950/50 border border-emerald-700 text-emerald-300 flex items-center gap-1.5">
                <Cloud className="w-3.5 h-3.5" />
                Firestore Live: {authUser.email ?? authUser.uid.slice(0, 8)}
              </span>
              <button
                type="button"
                onClick={() => void syncLocalTasksToCloud(authUser)}
                disabled={isSyncing}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-cyan-300 flex items-center gap-1.5 min-h-[36px]"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                Sync
              </button>
              <button
                type="button"
                onClick={() => void signOutFirestore()}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 flex items-center gap-1.5 min-h-[36px]"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </>
          ) : (
            <>
              <span className="px-3 py-1.5 rounded-lg bg-amber-950/40 border border-amber-700/70 text-amber-300 flex items-center gap-1.5">
                <CloudOff className="w-3.5 h-3.5" />
                Local Persistence Queue
              </span>
              <button
                type="button"
                data-testid="firestore-google-signin-btn"
                onClick={() => void handleGoogleSignIn()}
                className="px-3 py-1.5 rounded-lg bg-cyan-950/70 hover:bg-cyan-900 border border-cyan-600 text-cyan-200 font-bold flex items-center gap-1.5 min-h-[36px]"
              >
                <LogIn className="w-3.5 h-3.5" />
                Sign In to Sync Firestore
              </button>
            </>
          )}
        </div>
      </div>

      {firestoreError && (
        <div className="bg-amber-950/30 border border-amber-700/70 rounded-lg px-3 py-2 text-xs text-amber-300">
          Firestore Notice: {firestoreError} (Local remediation persistence remains active.)
        </div>
      )}

      {/* Progress & Filter Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Assignment Form (5 cols) */}
        <form
          onSubmit={(e) => void handleAssignTask(e)}
          className="lg:col-span-5 bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3 text-xs"
        >
          <div className="flex items-center gap-2 text-cyan-300 font-bold uppercase border-b border-slate-800 pb-2">
            <Plus className="w-4 h-4" /> Assign Remediation to PQC Failure
          </div>

          <div>
            <label className="block text-[10px] text-slate-400 uppercase mb-1">
              Target Failed / Pending Batch
            </label>
            <select
              data-testid="workflow-batch-select"
              value={selectedBatchId}
              onChange={(e) => setSelectedBatchId(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-slate-100 focus:outline-none focus:border-cyan-500"
            >
              {failedBatches.map((b) => (
                <option key={b.batchId} value={b.batchId}>
                  {b.batchId} — {b.status} ({b.s3Status})
                </option>
              ))}
              <option value="BATCH-PQC-20261116181458-0011">
                BATCH-PQC-20261116181458-0011 — OVERDUE (&gt;30m SLA)
              </option>
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] text-slate-400 uppercase mb-1">
                Assigned Engineer
              </label>
              <select
                data-testid="workflow-assignee-select"
                value={assignee}
                onChange={(e) => setAssignee(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-2 text-slate-100 focus:outline-none focus:border-cyan-500"
              >
                {ENGINEERS.map((eng) => (
                  <option key={eng} value={eng}>
                    {eng}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 uppercase mb-1">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as RemediationPriority)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-2 text-slate-100 focus:outline-none focus:border-cyan-500"
              >
                <option value="CRITICAL">CRITICAL</option>
                <option value="HIGH">HIGH</option>
                <option value="MEDIUM">MEDIUM</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[10px] text-slate-400 uppercase mb-1">
              Target SLA (UTC)
            </label>
            <input
              type="text"
              value={slaTargetUtc}
              onChange={(e) => setSlaTargetUtc(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-slate-100 focus:outline-none focus:border-cyan-500"
            />
          </div>

          <div>
            <label className="block text-[10px] text-slate-400 uppercase mb-1">
              Remediation Protocol &amp; Steps
            </label>
            <textarea
              rows={3}
              data-testid="workflow-action-input"
              value={remediationAction}
              onChange={(e) => setRemediationAction(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-slate-100 focus:outline-none focus:border-cyan-500"
            />
          </div>

          <button
            type="submit"
            data-testid="assign-remediation-btn"
            className="w-full bg-cyan-600 hover:bg-cyan-500 text-slate-950 font-bold py-2.5 rounded-lg transition-colors flex items-center justify-center gap-2 min-h-[40px]"
          >
            <ClipboardList className="w-4 h-4" />
            Assign Remediation Task
          </button>
        </form>

        {/* Task List & Completion Tracker (7 cols) */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs">
            <div className="flex items-center gap-3 text-[11px]">
              <span className="text-rose-300">
                OPEN: <strong>{openCount}</strong>
              </span>
              <span className="text-amber-300">
                IN PROGRESS: <strong>{inProgressCount}</strong>
              </span>
              <span className="text-emerald-300">
                CLOSED: <strong>{closedCount}</strong>
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(['ALL', 'OPEN', 'IN_PROGRESS', 'VERIFIED_CLOSED'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-2 py-1 rounded border text-[10px] min-h-[30px] ${
                    statusFilter === st
                      ? 'bg-cyan-950 text-cyan-300 border-cyan-500 font-bold'
                      : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3 max-h-[430px] overflow-y-auto pr-1">
            {visibleTasks.length === 0 ? (
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-6 text-center text-xs text-slate-500">
                No remediation tasks match filter {statusFilter}.
              </div>
            ) : (
              visibleTasks.map((task) => (
                <div
                  key={task.id}
                  data-testid={`remediation-task-${task.id}`}
                  className={`bg-slate-950 border rounded-xl p-4 space-y-2.5 text-xs ${
                    task.status === 'VERIFIED_CLOSED'
                      ? 'border-emerald-800/70'
                      : task.priority === 'CRITICAL'
                      ? 'border-rose-800/70'
                      : 'border-slate-800'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() => onInspectBatch?.(task.batchId)}
                        className="font-bold text-cyan-300 hover:underline"
                      >
                        {task.batchId}
                      </button>
                      <StatusBadge
                        status={
                          task.status === 'VERIFIED_CLOSED'
                            ? 'VERIFIED'
                            : task.status === 'IN_PROGRESS'
                            ? 'WARNING'
                            : 'CRITICAL'
                        }
                        text={task.status}
                        size="sm"
                      />
                      <span className="text-[10px] px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-300">
                        {task.priority}
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-400 flex items-center gap-1">
                      <UserCheck className="w-3 h-3 text-indigo-400" />
                      {task.assignee}
                    </span>
                  </div>

                  <div className="text-[11px] text-rose-300/90">{task.failureReason}</div>
                  <div className="text-[11px] text-slate-200 bg-slate-900/90 border border-slate-800 rounded-lg p-2.5">
                    {task.remediationAction}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[10px] text-slate-400">
                    <span>
                      SLA: <strong className="text-slate-300">{task.slaTargetUtc}</strong> |{' '}
                      {task.firestoreSynced ? 'Firestore Synced' : 'Local Cached'}
                    </span>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleAutoCheckBatchStatus(task)}
                        className="px-2 py-1 rounded bg-indigo-950/70 hover:bg-indigo-900 border border-indigo-700 text-indigo-200 flex items-center gap-1 min-h-[30px]"
                        title="Automatically evaluate WORM batch lock state and advance remediation status"
                      >
                        <ShieldCheck className="w-3 h-3" /> Auto-Check
                      </button>

                      {task.status === 'OPEN' && (
                        <button
                          type="button"
                          onClick={() => void handleTransitionStatus(task, 'IN_PROGRESS')}
                          className="px-2 py-1 rounded bg-amber-950/70 hover:bg-amber-900 border border-amber-700 text-amber-200 min-h-[30px]"
                        >
                          Start Work
                        </button>
                      )}

                      {task.status !== 'VERIFIED_CLOSED' && (
                        <button
                          type="button"
                          onClick={() => void handleTransitionStatus(task, 'VERIFIED_CLOSED')}
                          className="px-2 py-1 rounded bg-emerald-950/70 hover:bg-emerald-900 border border-emerald-700 text-emerald-200 flex items-center gap-1 min-h-[30px]"
                        >
                          <CheckCircle2 className="w-3 h-3" /> Mark Verified
                        </button>
                      )}

                      {task.status === 'VERIFIED_CLOSED' && (
                        <button
                          type="button"
                          onClick={() => void handleTransitionStatus(task, 'OPEN')}
                          className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 min-h-[30px]"
                        >
                          Reopen
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => void handleDeleteTask(task)}
                        aria-label={`Delete task ${task.id}`}
                        className="p-1.5 rounded bg-slate-900 hover:bg-rose-950 border border-slate-800 hover:border-rose-700 text-slate-400 hover:text-rose-300 min-h-[30px]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
