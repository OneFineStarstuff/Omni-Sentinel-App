import React, { useState } from 'react';
import {
  ListChecks,
  Plus,
  CheckCircle2,
  Clock,
  AlertTriangle,
  User,
  Shield,
  Activity,
  ArrowRight,
  Filter,
  Trash2,
  Calendar,
  ExternalLink,
  ChevronDown,
} from 'lucide-react';
import { useToast } from '../ui/Toast';

export interface MitigationTask {
  id: string;
  title: string;
  description: string;
  assignee: string;
  role: string;
  priority: 'CRITICAL' | 'HIGH' | 'MEDIUM';
  status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'BLOCKED';
  linkedMetric: 'G-SRI' | 'S_sys' | 'C-SRI' | 'CCR-I' | 'Δ_drift' | 'p(doom)';
  targetMetricThreshold: string;
  currentMetricValue: string;
  dueDate: string;
  regulatoryAnchor: string;
  actionProtocol: string;
}

const INITIAL_MITIGATION_TASKS: MitigationTask[] = [
  {
    id: 'MIT-001',
    title: 'Engage Supervisory Liquidity Throttling & Trading Quotas',
    description: 'Enforce algorithmic agent trading transaction delay (100ms) and cap high-frequency volume to mitigate systemic herd contagion across member G-SIFIs.',
    assignee: 'Elena Rostova',
    role: 'Chief Risk Officer (Supervisory College)',
    priority: 'CRITICAL',
    status: 'IN_PROGRESS',
    linkedMetric: 'G-SRI',
    targetMetricThreshold: '< 0.700',
    currentMetricValue: '0.650 (Approaching)',
    dueDate: '2026-10-15',
    regulatoryAnchor: 'Basel III/IV Pillar 2 & SR 11-7',
    actionProtocol: 'Protocol SGR-028 Clause 4.2 Circuit-Breaker Interlock',
  },
  {
    id: 'MIT-002',
    title: 'Container cgroup Freezing & Sub-Agent Queue Isolation',
    description: 'Execute kernel-level Linux cgroups v2 freezing across non-essential worker nodes to halt recursive autonomous agent spawning before token limits exhaust.',
    assignee: 'Marcus Vance',
    role: 'Lead DevSecOps Engineer',
    priority: 'CRITICAL',
    status: 'PENDING',
    linkedMetric: 'S_sys',
    targetMetricThreshold: '< 0.350',
    currentMetricValue: '0.925 (BREACH)',
    dueDate: '2026-10-13',
    regulatoryAnchor: 'EU AI Act Art. 14 & DORA Art. 16',
    actionProtocol: 'Tier-1 SCRAM Instant Isolation Protocol (50ms SLA)',
  },
  {
    id: 'MIT-003',
    title: 'Quarantine Shared Vector Embedding Pools & Isolate Index Shards',
    description: 'Isolate shared HNSW Pinecone and Milvus vector indices exhibiting high cross-institutional covariance to stop algorithmic drift contamination.',
    assignee: 'Dr. Aris Thorne',
    role: 'Principal RAG Architect',
    priority: 'HIGH',
    status: 'IN_PROGRESS',
    linkedMetric: 'C-SRI',
    targetMetricThreshold: '< 0.650',
    currentMetricValue: '0.880 (BREACH)',
    dueDate: '2026-10-16',
    regulatoryAnchor: 'NIST AI 600-1 §3.4 & ISO/IEC 42001',
    actionProtocol: 'Cryptographic Vector HMAC Provenance Audit',
  },
  {
    id: 'MIT-004',
    title: 'Hardware vTPM 2.0 PCR[10] Quorum Re-attestation',
    description: 'Force remote attestation quote refresh on nodes exhibiting measurement jitter and revoke ephemeral keys for unverified AMD SEV-SNP enclaves.',
    assignee: 'Sophia Chen',
    role: 'Cryptographic Hardware Specialist',
    priority: 'CRITICAL',
    status: 'COMPLETED',
    linkedMetric: 'CCR-I',
    targetMetricThreshold: '> 0.850',
    currentMetricValue: '0.650 (Elevated)',
    dueDate: '2026-10-14',
    regulatoryAnchor: 'NIST SP 800-193 Platform Firmware Resilience',
    actionProtocol: 'Zero-Trust Enclave PCR Quorum Re-verification',
  },
  {
    id: 'MIT-005',
    title: 'StaR-MoE Expert Routing Weight Freeze & KV-Cache Flush',
    description: 'Lock routing softmax gates on Expert #14 to eliminate evaluation-aware alignment deception and roll back weights to the last PQC-signed baseline.',
    assignee: 'Tariq Al-Mansoor',
    role: 'Head of Alignment Verification',
    priority: 'HIGH',
    status: 'IN_PROGRESS',
    linkedMetric: 'Δ_drift',
    targetMetricThreshold: '< 0.050',
    currentMetricValue: '0.078 (Warning)',
    dueDate: '2026-10-17',
    regulatoryAnchor: 'CFE-1.0 Constitutional Invariant CI-002',
    actionProtocol: 'NIST FIPS 204 ML-DSA-87 Checkpoint Rollback',
  },
];

interface MitigationActionPlannerProps {
  onMetricDrilldown?: (metric: string) => void;
}

export const MitigationActionPlanner: React.FC<MitigationActionPlannerProps> = ({ onMetricDrilldown }) => {
  const { showToast } = useToast();
  const [tasks, setTasks] = useState<MitigationTask[]>(INITIAL_MITIGATION_TASKS);
  const [filterPriority, setFilterPriority] = useState<string>('ALL');
  const [filterMetric, setFilterMetric] = useState<string>('ALL');
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState<boolean>(false);

  // Form State
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newAssignee, setNewAssignee] = useState('');
  const [newRole, setNewRole] = useState('SecOps Watchstander');
  const [newPriority, setNewPriority] = useState<MitigationTask['priority']>('CRITICAL');
  const [newMetric, setNewMetric] = useState<MitigationTask['linkedMetric']>('G-SRI');
  const [newThreshold, setNewThreshold] = useState('< 0.700');
  const [newDueDate, setNewDueDate] = useState('2026-10-20');
  const [newRegAnchor, setNewRegAnchor] = useState('EU AI Act & NIST AI RMF');

  const filteredTasks = tasks.filter((t) => {
    if (filterPriority !== 'ALL' && t.priority !== filterPriority) return false;
    if (filterMetric !== 'ALL' && t.linkedMetric !== filterMetric) return false;
    if (filterStatus !== 'ALL' && t.status !== filterStatus) return false;
    return true;
  });

  const handleStatusChange = (id: string, newStatus: MitigationTask['status']) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, status: newStatus } : t))
    );
    showToast(`Task ${id} marked as ${newStatus}`);
  };

  const handleCreateTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newAssignee.trim()) {
      showToast('Please provide a title and assignee for the mitigation task.');
      return;
    }

    const newTask: MitigationTask = {
      id: `MIT-${(tasks.length + 1).toString().padStart(3, '0')}`,
      title: newTitle,
      description: newDesc || 'Remediation task targeting G-SRI and systemic risk metrics.',
      assignee: newAssignee,
      role: newRole,
      priority: newPriority,
      status: 'PENDING',
      linkedMetric: newMetric,
      targetMetricThreshold: newThreshold,
      currentMetricValue: 'Active Telemetry Observed',
      dueDate: newDueDate,
      regulatoryAnchor: newRegAnchor,
      actionProtocol: 'Supervisory Governance Remediation Standard',
    };

    setTasks([newTask, ...tasks]);
    setIsCreateModalOpen(false);
    setNewTitle('');
    setNewDesc('');
    setNewAssignee('');
    showToast(`Remediation task ${newTask.id} created and linked to ${newMetric}`);
  };

  const handleDeleteTask = (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
    showToast(`Task ${id} removed`);
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-2xl mb-8 font-sans">
      {/* Header */}
      <div className="p-5 border-b border-slate-800 bg-slate-950/70 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-indigo-500/10 border border-indigo-500/30 rounded-lg text-indigo-400">
            <ListChecks className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-slate-100 font-mono tracking-wide">
                MITIGATION ACTION PLANNER
              </h2>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/40">
                G-SRI LINKED REMEDIATION
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5 font-mono">
              Define, assign, and track targeted remediation tasks for high-severity systemic risks tied directly to live G-SRI telemetry metrics.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsCreateModalOpen(true)}
            className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-mono font-bold flex items-center gap-1.5 transition-colors shadow-lg"
          >
            <Plus className="w-3.5 h-3.5" />
            DEFINE REMEDIATION TASK
          </button>
        </div>
      </div>

      {/* Filter Strip */}
      <div className="p-4 bg-slate-950/40 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-slate-500" />
            <span className="text-slate-400">Metric:</span>
            <select
              value={filterMetric}
              onChange={(e) => setFilterMetric(e.target.value)}
              className="bg-slate-900 border border-slate-700 text-slate-200 rounded px-2 py-1 text-xs outline-none focus:border-indigo-500"
            >
              <option value="ALL">All Metrics</option>
              <option value="G-SRI">G-SRI (Global SRI)</option>
              <option value="S_sys">S_sys (Systemic Risk)</option>
              <option value="C-SRI">C-SRI (Corporate SRI)</option>
              <option value="CCR-I">CCR-I (Containment Readiness)</option>
              <option value="Δ_drift">Δ_drift (Cognitive Drift)</option>
              <option value="p(doom)">p(doom) (Existential)</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-slate-400">Priority:</span>
            <select
              value={filterPriority}
              onChange={(e) => setFilterPriority(e.target.value)}
              className="bg-slate-900 border border-slate-700 text-slate-200 rounded px-2 py-1 text-xs outline-none focus:border-indigo-500"
            >
              <option value="ALL">All Priorities</option>
              <option value="CRITICAL">Critical</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-slate-400">Status:</span>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="bg-slate-900 border border-slate-700 text-slate-200 rounded px-2 py-1 text-xs outline-none focus:border-indigo-500"
            >
              <option value="ALL">All Statuses</option>
              <option value="PENDING">Pending</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="COMPLETED">Completed</option>
              <option value="BLOCKED">Blocked</option>
            </select>
          </div>
        </div>

        <span className="text-slate-500 text-[11px]">
          {filteredTasks.length} Active Remediation Task{filteredTasks.length !== 1 ? 's' : ''}
        </span>
      </div>

      {/* Tasks Table / Card List */}
      <div className="p-5 bg-slate-950/80 space-y-3">
        {filteredTasks.length === 0 ? (
          <div className="text-center py-10 text-slate-500 font-mono text-xs">
            <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2 opacity-60" />
            No remediation tasks match current filter criteria.
          </div>
        ) : (
          filteredTasks.map((task) => {
            const isCritical = task.priority === 'CRITICAL';
            const isCompleted = task.status === 'COMPLETED';

            return (
              <div
                key={task.id}
                className={`p-4 rounded-xl border transition-all duration-200 ${
                  isCompleted
                    ? 'bg-slate-950/60 border-slate-800/80 opacity-75'
                    : isCritical
                    ? 'bg-rose-950/20 border-rose-900/60 hover:border-rose-500'
                    : 'bg-slate-900/70 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2 mb-2 font-mono">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-800 text-slate-300 border border-slate-700">
                      {task.id}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                        task.priority === 'CRITICAL'
                          ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                          : task.priority === 'HIGH'
                          ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                          : 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
                      }`}
                    >
                      {task.priority}
                    </span>
                    <button
                      onClick={() => onMetricDrilldown && onMetricDrilldown(task.linkedMetric)}
                      className="px-2.5 py-0.5 rounded text-[10px] font-bold bg-indigo-950 text-indigo-300 border border-indigo-700 flex items-center gap-1 hover:bg-indigo-900 transition-colors"
                      title="Drill-down to linked G-SRI metric telemetry"
                    >
                      <Activity className="w-3 h-3 text-indigo-400" />
                      <span>METRIC: {task.linkedMetric}</span>
                    </button>
                  </div>

                  {/* Status Dropdown */}
                  <div className="flex items-center gap-2">
                    <select
                      value={task.status}
                      onChange={(e) => handleStatusChange(task.id, e.target.value as any)}
                      className={`rounded px-2.5 py-1 text-[11px] font-bold border outline-none cursor-pointer ${
                        task.status === 'COMPLETED'
                          ? 'bg-emerald-950 text-emerald-300 border-emerald-700'
                          : task.status === 'IN_PROGRESS'
                          ? 'bg-cyan-950 text-cyan-300 border-cyan-700'
                          : task.status === 'BLOCKED'
                          ? 'bg-rose-950 text-rose-300 border-rose-700'
                          : 'bg-slate-800 text-slate-300 border-slate-700'
                      }`}
                    >
                      <option value="PENDING">PENDING</option>
                      <option value="IN_PROGRESS">IN PROGRESS</option>
                      <option value="COMPLETED">COMPLETED</option>
                      <option value="BLOCKED">BLOCKED</option>
                    </select>
                    <button
                      onClick={() => handleDeleteTask(task.id)}
                      className="text-slate-500 hover:text-rose-400 p-1"
                      title="Delete task"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Task Title & Description */}
                <h3 className="text-sm font-bold text-slate-100 font-mono">{task.title}</h3>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">{task.description}</p>

                {/* Metadata Grid */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-3 pt-3 border-t border-slate-800/80 text-xs font-mono">
                  <div>
                    <span className="text-[10px] text-slate-500 block uppercase">Assignee</span>
                    <span className="text-slate-200 font-medium flex items-center gap-1 mt-0.5">
                      <User className="w-3 h-3 text-cyan-400" /> {task.assignee}
                    </span>
                    <span className="text-[9px] text-slate-500 block">{task.role}</span>
                  </div>

                  <div>
                    <span className="text-[10px] text-slate-500 block uppercase">Target SLA Threshold</span>
                    <span className="text-emerald-400 font-bold block mt-0.5">
                      {task.targetMetricThreshold}
                    </span>
                    <span className="text-[9px] text-slate-400">Observed: {task.currentMetricValue}</span>
                  </div>

                  <div>
                    <span className="text-[10px] text-slate-500 block uppercase">Regulatory Anchor</span>
                    <span className="text-indigo-300 block mt-0.5 font-medium">{task.regulatoryAnchor}</span>
                    <span className="text-[9px] text-slate-500 truncate block">{task.actionProtocol}</span>
                  </div>

                  <div>
                    <span className="text-[10px] text-slate-500 block uppercase">Target Completion</span>
                    <span className="text-slate-300 flex items-center gap-1 mt-0.5">
                      <Calendar className="w-3 h-3 text-amber-400" /> {task.dueDate}
                    </span>
                    <span className="text-[9px] text-slate-500">Supervisory Review Scheduled</span>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Create Task Modal */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-xl max-w-lg w-full p-6 space-y-4 font-mono shadow-2xl text-xs">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-100 uppercase">
                  Define Mitigation Task for G-SRI Metric
                </h3>
                <span className="text-[10px] text-slate-500">
                  Assign high-severity remediation to supervisory personnel
                </span>
              </div>
              <button
                onClick={() => setIsCreateModalOpen(false)}
                className="text-slate-400 hover:text-slate-200 text-sm"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateTask} className="space-y-3">
              <div>
                <label className="block text-slate-400 text-[10px] uppercase mb-1">Task Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Freeze StaR-MoE Routing Gates on Liquidity Clusters"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 text-slate-200 rounded p-2 focus:border-indigo-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-400 text-[10px] uppercase mb-1">Description &amp; Action Plan</label>
                <textarea
                  rows={2}
                  placeholder="Specific remediation actions and cgroup/firewall protocols to execute..."
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 text-slate-200 rounded p-2 focus:border-indigo-500 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 text-[10px] uppercase mb-1">Assignee Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., Dr. Elena Vance"
                    value={newAssignee}
                    onChange={(e) => setNewAssignee(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 text-slate-200 rounded p-2 focus:border-indigo-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 text-[10px] uppercase mb-1">Linked G-SRI Metric</label>
                  <select
                    value={newMetric}
                    onChange={(e) => setNewMetric(e.target.value as any)}
                    className="w-full bg-slate-950 border border-slate-700 text-slate-200 rounded p-2 focus:border-indigo-500 outline-none"
                  >
                    <option value="G-SRI">G-SRI (Global Systemic Risk)</option>
                    <option value="S_sys">S_sys (Systemic Risk Index)</option>
                    <option value="C-SRI">C-SRI (Corporate Interdependence)</option>
                    <option value="CCR-I">CCR-I (Containment Readiness)</option>
                    <option value="Δ_drift">Δ_drift (Cognitive Drift)</option>
                    <option value="p(doom)">p(doom) (Existential Risk)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-400 text-[10px] uppercase mb-1">Priority</label>
                  <select
                    value={newPriority}
                    onChange={(e) => setNewPriority(e.target.value as any)}
                    className="w-full bg-slate-950 border border-slate-700 text-slate-200 rounded p-2 focus:border-indigo-500 outline-none"
                  >
                    <option value="CRITICAL">CRITICAL</option>
                    <option value="HIGH">HIGH</option>
                    <option value="MEDIUM">MEDIUM</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 text-[10px] uppercase mb-1">Target Threshold</label>
                  <input
                    type="text"
                    value={newThreshold}
                    onChange={(e) => setNewThreshold(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 text-slate-200 rounded p-2 focus:border-indigo-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 text-[10px] uppercase mb-1">Due Date</label>
                  <input
                    type="date"
                    value={newDueDate}
                    onChange={(e) => setNewDueDate(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 text-slate-200 rounded p-2 focus:border-indigo-500 outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded font-bold"
                >
                  CANCEL
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded font-bold shadow-lg"
                >
                  SAVE &amp; TRACK TASK
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
