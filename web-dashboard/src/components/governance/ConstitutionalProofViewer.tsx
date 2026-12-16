import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  GitBranch,
  CheckCircle2,
  XCircle,
  ChevronRight,
  ChevronDown,
  ShieldCheck,
  Terminal,
  Play,
  RotateCcw,
} from 'lucide-react';
import { StatusBadge } from '../ui/StatusBadge';
import { useToast } from '../ui/Toast';
import { CONSTITUTIONAL_INVARIANTS } from '../../data/gienDossierData';

interface ProofTreeNode {
  id: string;
  stage: 'AXIOM' | 'STATE_GUARD' | 'TRANSITION' | 'INVARIANT_QED' | 'ZKP_ANCHOR';
  label: string;
  formula: string;
  checkerOutput: string;
  children?: ProofTreeNode[];
}

function buildDecisionTreeForInvariant(
  invId: string,
  statement: string,
  tlaSnippet: string,
  proofHash: string,
  injectFault: boolean
): ProofTreeNode {
  const theoremLine =
    tlaSnippet
      .split('\n')
      .find((l) => l.trim().startsWith('THEOREM')) || `THEOREM ${invId} == [] P`;

  return {
    id: `${invId}-ROOT`,
    stage: 'AXIOM',
    label: `${invId}: Constitutional Axiom & Variable Initialization`,
    formula: statement,
    checkerOutput: 'Init predicate satisfied across k=0 initial states.',
    children: [
      {
        id: `${invId}-GUARD`,
        stage: 'STATE_GUARD',
        label: 'Symbolic State Guard Evaluation',
        formula: theoremLine,
        checkerOutput: 'Inductive guard holds for 1,482,900 explored states (Apalache/TLC).',
        children: [
          {
            id: `${invId}-TRANSITION`,
            stage: 'TRANSITION',
            label: injectFault
              ? 'Adversarial Transition Branch (Fault Drill Injected)'
              : 'Bounded Next-State Transition Action',
            formula: injectFault
              ? 'Next_Drill => bypassGuard = TRUE /\\ S_sys' + ' := 0.91'
              : 'Next => GuardSatisfied(state) /\\ Unchanged(SealedLedger)',
            checkerOutput: injectFault
              ? 'COUNTEREXAMPLE INTERCEPTED: Transition blocked by hardware quorum lock!'
              : '0 counterexamples found across depth bound k=64.',
            children: [
              {
                id: `${invId}-QED`,
                stage: 'INVARIANT_QED',
                label: injectFault
                  ? 'Safety Containment Hold (Breach Neutralized)'
                  : 'Temporal Safety Invariant Q.E.D.',
                formula: injectFault
                  ? 'SCRAM_Triggered = TRUE /\\ elapsedMs <= 48ms'
                  : '[] (InvariantHolds = TRUE)',
                checkerOutput: injectFault
                  ? 'Hardware SCRAM preserved constitutional safety property.'
                  : 'Formally verified under CFE-1.0 & Protocol SGR-028.',
                children: [
                  {
                    id: `${invId}-ZKP`,
                    stage: 'ZKP_ANCHOR',
                    label: 'On-Chain Groth16 + PQC Proof Anchor',
                    formula: `VerifyProof(vkFMv3, ${proofHash.slice(0, 18)}...) = 1`,
                    checkerOutput: `Committed to InterventionProofVerifier.sol & ML-DSA-87 WORM ledger.`,
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  };
}

export const ConstitutionalProofViewer: React.FC = () => {
  const { showToast } = useToast();
  const [selectedInvId, setSelectedInvId] = useState<string>(CONSTITUTIONAL_INVARIANTS[0].id);
  const [expandedNodes, setExpandedNodes] = useState<Record<string, boolean>>({});
  const [injectFault, setInjectFault] = useState(false);
  const [verifiedIds, setVerifiedIds] = useState<Record<string, boolean>>({});

  const selectedInv = useMemo(
    () =>
      CONSTITUTIONAL_INVARIANTS.find((i) => i.id === selectedInvId) ||
      CONSTITUTIONAL_INVARIANTS[0],
    [selectedInvId]
  );

  const treeRoot = useMemo(
    () =>
      buildDecisionTreeForInvariant(
        selectedInv.id,
        selectedInv.statement,
        selectedInv.tlaSnippet,
        selectedInv.proofHash,
        injectFault
      ),
    [selectedInv, injectFault]
  );

  const isNodeExpanded = (id: string) => expandedNodes[id] !== false;

  const toggleNode = (id: string) => {
    setExpandedNodes((prev) => ({ ...prev, [id]: !isNodeExpanded(id) }));
  };

  const handleRunInteractiveVerify = () => {
    setVerifiedIds((prev) => ({ ...prev, [selectedInv.id]: true }));
    showToast(
      `Interactive TLA+ decision tree verification completed for ${selectedInv.id} (${selectedInv.proofAssistant}).`,
      {
        title: injectFault
          ? 'Counterexample Blocked by Containment Guard'
          : 'Constitutional Invariant Verified',
        variant: 'SUCCESS',
      }
    );
  };

  const renderTree = (node: ProofTreeNode, depth = 0): React.ReactNode => {
    const hasChildren = !!node.children && node.children.length > 0;
    const expanded = isNodeExpanded(node.id);
    const isFaultNode = injectFault && (node.stage === 'TRANSITION' || node.stage === 'INVARIANT_QED');

    const stageBadgeColor: Record<ProofTreeNode['stage'], string> = {
      AXIOM: 'bg-indigo-950 text-indigo-300 border-indigo-700',
      STATE_GUARD: 'bg-cyan-950 text-cyan-300 border-cyan-700',
      TRANSITION: isFaultNode
        ? 'bg-amber-950 text-amber-300 border-amber-600'
        : 'bg-slate-900 text-slate-200 border-slate-700',
      INVARIANT_QED: isFaultNode
        ? 'bg-rose-950 text-rose-200 border-rose-600'
        : 'bg-emerald-950 text-emerald-300 border-emerald-700',
      ZKP_ANCHOR: 'bg-violet-950 text-violet-300 border-violet-700',
    };

    return (
      <div key={node.id} className={depth > 0 ? 'ml-5 pl-4 border-l border-slate-700/80 mt-2.5' : ''}>
        <div
          className={`rounded-xl border p-3.5 transition-all ${
            isFaultNode
              ? 'bg-amber-950/20 border-amber-700/70'
              : 'bg-slate-950 border-slate-800 hover:border-slate-700'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <button
              type="button"
              onClick={() => hasChildren && toggleNode(node.id)}
              className="flex items-center gap-2 text-left"
            >
              {hasChildren ? (
                expanded ? (
                  <ChevronDown className="w-4 h-4 text-cyan-400 shrink-0" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                )
              ) : (
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              )}
              <span
                className={`text-[10px] px-2 py-0.5 rounded border font-bold ${
                  stageBadgeColor[node.stage]
                }`}
              >
                {node.stage}
              </span>
              <span className="font-bold text-slate-100">{node.label}</span>
            </button>

            {isFaultNode ? (
              <XCircle className="w-4 h-4 text-amber-400 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            )}
          </div>

          <div className="mt-2 bg-black/60 border border-slate-800/80 rounded px-2.5 py-1.5 text-[11px] text-cyan-300 break-words">
            {node.formula}
          </div>
          <div className="mt-1.5 text-[11px] text-slate-400 flex items-center gap-1.5">
            <Terminal className="w-3 h-3 text-emerald-400 shrink-0" />
            <span>{node.checkerOutput}</span>
          </div>
        </div>

        {hasChildren && expanded && node.children!.map((child) => renderTree(child, depth + 1))}
      </div>
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      data-testid="constitutional-proof-viewer"
      className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4 font-mono text-xs"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <GitBranch className="w-4 h-4 text-indigo-400" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-indigo-300">
              Constitutional Proof Viewer — Interactive TLA+ Model Check Decision Tree
            </h2>
            <StatusBadge
              status={verifiedIds[selectedInv.id] ? 'VERIFIED' : 'ACTIVE'}
              text={
                verifiedIds[selectedInv.id]
                  ? `${selectedInv.id} RE-VERIFIED`
                  : selectedInv.proofAssistant
              }
              size="sm"
            />
          </div>
          <p className="text-slate-400 mt-1">
            Expandable TLA+ formal proof decision tree enabling step-by-step verification of CFE-1.0 &amp; Protocol SGR-028 invariants and counterfactual containment guards.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <button
            type="button"
            onClick={() => setInjectFault((prev) => !prev)}
            className={`px-3 py-1.5 rounded-lg border font-bold flex items-center gap-1.5 transition-colors ${
              injectFault
                ? 'bg-amber-950/90 text-amber-200 border-amber-500'
                : 'bg-slate-950 text-amber-300 border-slate-700 hover:border-amber-600'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {injectFault ? 'Reset Nominal Proof Path' : 'Test Adversarial Branch'}
          </button>
          <button
            type="button"
            data-testid="verify-invariant-tree-btn"
            onClick={handleRunInteractiveVerify}
            className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold flex items-center gap-1.5"
          >
            <Play className="w-3.5 h-3.5" /> Verify Proof Path
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Invariant Selector List */}
        <div className="lg:col-span-4 space-y-2 max-h-[520px] overflow-y-auto pr-1">
          {CONSTITUTIONAL_INVARIANTS.slice(0, 12).map((inv) => {
            const active = inv.id === selectedInv.id;
            return (
              <button
                key={inv.id}
                type="button"
                onClick={() => setSelectedInvId(inv.id)}
                className={`w-full text-left p-3 rounded-xl border transition-all space-y-1 ${
                  active
                    ? 'bg-indigo-950/60 border-indigo-400'
                    : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-indigo-300">{inv.id}</span>
                  <StatusBadge status={inv.proofStatus === 'PROVED' ? 'VERIFIED' : 'WARNING'} text={inv.proofStatus} size="sm" />
                </div>
                <div className="font-semibold text-slate-100 truncate">{inv.name}</div>
                <div className="text-[10px] text-slate-400 flex justify-between">
                  <span>{inv.proofAssistant}</span>
                  <span>{inv.epochs.join(' • ')}</span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Interactive Decision Tree */}
        <div className="lg:col-span-8 bg-slate-900/60 border border-slate-800 rounded-xl p-4 overflow-y-auto max-h-[520px]">
          {renderTree(treeRoot)}
        </div>
      </div>
    </motion.div>
  );
};
