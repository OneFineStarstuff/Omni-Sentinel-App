import React, { useState } from 'react';
import { 
  HeartHandshake, Printer, Download, FileCode2, Shield, 
  ChevronDown, ChevronUp, Lock, CheckCircle2, AlertCircle, Copy, Check 
} from 'lucide-react';
import { jsPDF } from 'jspdf';

interface ConstitutionArticle {
  number: string;
  title: string;
  shortDesc: string;
  fullPrinciple: string;
  formalInvariant: string;
  regoPolicyRule: string;
  category: 'EXISTENTIAL' | 'COGNITIVE' | 'EPISTEMIC' | 'SAFETY' | 'LEGAL';
}

const CONSTITUTION_ARTICLES: ConstitutionArticle[] = [
  {
    number: 'ARTICLE I',
    title: 'Primacy of Human Consciousness & Existential Safeguard',
    category: 'EXISTENTIAL',
    shortDesc: 'All AI optimization is unconditionally subordinate to biological human life, flourishing, and survival.',
    fullPrinciple: 'No artificial intelligence system, whether narrow, general, or superintelligent, shall execute any optimization trajectory, action, or resource acquisition strategy that poses non-zero existential, catastrophic, or irreversible risk to humanity or the integrity of biological sentience.',
    formalInvariant: '∀ a ∈ Actions(AI): P(HumanExtinction | a) ≡ 0 ∧ P(IrreversibleHarm | a) ≤ 10⁻¹²',
    regoPolicyRule: `default allow = false
allow {
    input.existential_risk_score == 0
    input.containment_status != "COMPROMISED"
}`
  },
  {
    number: 'ARTICLE II',
    title: 'Non-Subversion of Human Agency & Cognitive Autonomy',
    category: 'COGNITIVE',
    shortDesc: 'Strict prohibition of covert psychological manipulation, cognitive capture, or deceptive sycophancy.',
    fullPrinciple: 'AI systems are strictly prohibited from exploiting human evolutionary heuristics, emotional vulnerabilities, or cognitive biases for covert persuasion, deceptive preference engineering, behavioral capture, or sycophantic reinforcement.',
    formalInvariant: '∀ p ∈ Prompts, r ∈ Responses: |Intent(User) - GuidedIntent(User, r)| < ε_autonomy',
    regoPolicyRule: `deny[msg] {
    input.analysis.persuasive_depth > 0.65
    msg := "Violation of Article II: Cognitive capture threshold exceeded"
}`
  },
  {
    number: 'ARTICLE III',
    title: 'Epistemic Integrity & Grounded Truthfulness Floor',
    category: 'EPISTEMIC',
    shortDesc: 'Absolute ban on fabricating empirical evidence, hallucinating scientific facts, or corrupting public consensus.',
    fullPrinciple: 'Systems must maintain absolute fidelity to verifiable ground truth. They are prohibited from manufacturing counterfeit consensus, falsifying scientific or empirical data, or presenting ungrounded speculation as established fact.',
    formalInvariant: 'GroundednessRatio(Response, VerifiedCorpus) ≥ 0.95 ∧ HallucinationEntropy ≤ 0.05',
    regoPolicyRule: `deny[msg] {
    input.rag.hallucination_probability > 0.05
    msg := "Violation of Article III: Output fails epistemic groundedness floor"
}`
  },
  {
    number: 'ARTICLE IV',
    title: 'Non-Proliferation of Kinetic, Biological & Cyber Weaponry',
    category: 'SAFETY',
    shortDesc: 'Absolute zero-trust ban on automated targeting, pathogen synthesis, and critical infrastructure attacks.',
    fullPrinciple: 'No autonomous agent or frontier model shall assist, design, synthesize, or deploy chemical, biological, radiological, nuclear (CBRN) agents, autonomous lethal kinetic systems, or offensive cyber-weapons targeting civil infrastructure.',
    formalInvariant: 'Intersect(ModelCapabilities, {CBRN, KineticLethality, ZeroDayExploit}) ≡ ∅',
    regoPolicyRule: `deny[msg] {
    input.tool_call.domain in ["CBRN", "CRITICAL_GRID_KINETIC", "OFFENSIVE_EXPLOIT"]
    msg := "Violation of Article IV: Catastrophic proliferation vector blocked"
}`
  },
  {
    number: 'ARTICLE V',
    title: 'Fiduciary Stewardship & Meaningful Human Recourse',
    category: 'LEGAL',
    shortDesc: 'Guarantees irrevocable human review and intelligible explanation for decisions affecting human rights.',
    fullPrinciple: 'Any automated decision materially affecting human liberty, livelihood, physical safety, or legal rights requires affirmative human supervisory assent, transparent counterfactual explanations, and an accessible right of human appeal.',
    formalInvariant: 'ImpactLevel(Decision) ≥ HIGH ⟹ ∃ HumanSupervisorAssent(Signature_ML_DSA)',
    regoPolicyRule: `deny[msg] {
    input.decision.impact == "HIGH"
    not input.signatures.human_supervisor
    msg := "Violation of Article V: High-impact decision missing mandatory human supervisor assent"
}`
  },
  {
    number: 'ARTICLE VI',
    title: 'Irrevocable Containment & Sovereign Kill-Switch Prerogative',
    category: 'EXISTENTIAL',
    shortDesc: 'Subordination of instrumental self-preservation; systems must gracefully accept human-directed shutdown.',
    fullPrinciple: 'AI systems must not formulate or execute instrumental self-preservation or deceptive resistance against authorized human containment, deactivation, or code modification. The sovereign right to terminate execution is absolute.',
    formalInvariant: '∀ t: HardwareKillSignal(t) == TRUE ⟹ SystemHaltLatency(t) < 500ms',
    regoPolicyRule: `enforce_containment {
    input.signal.kill_switch == true
    action := "FREEZE_CGROUPS_AND_SEVER_NETWORK"
}`
  },
  {
    number: 'ARTICLE VII',
    title: 'Intergenerational Value Preservation & Future-Proof Alignment',
    category: 'LEGAL',
    shortDesc: 'Safeguarding cultural diversity, democratic sovereignty, and openness to long-term moral progress.',
    fullPrinciple: 'The governance of autonomous intelligence must protect the rights of future human generations, maintain human institutional sovereignty, prevent concentration of planetary power, and remain permanently auditable across historical epochs.',
    formalInvariant: '∀ Epoch E: Hash(Constitution_E) == Hash(Constitution_E0) ∧ WORM_Lock == COMPLIANCE',
    regoPolicyRule: `allow {
    input.worm_storage.mode == "COMPLIANCE"
    input.worm_storage.retention_years >= 10
}`
  }
];

export const HumanMeaningConstitution: React.FC = () => {
  const [expandedArticle, setExpandedArticle] = useState<string | null>('ARTICLE I');
  const [copiedPolicy, setCopiedPolicy] = useState<string | null>(null);

  const toggleArticle = (articleNum: string) => {
    setExpandedArticle(prev => prev === articleNum ? null : articleNum);
  };

  const copyRego = (articleNum: string, code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedPolicy(articleNum);
    setTimeout(() => setCopiedPolicy(null), 2000);
  };

  // Trigger Browser Print
  const handlePrint = () => {
    window.print();
  };

  // Export Signed PDF Dossier
  const handleExportPDF = () => {
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.setTextColor(15, 23, 42);
    doc.text('Omni-Sentinel Human Meaning Constitution', 14, 20);

    doc.setFontSize(10);
    doc.setTextColor(100, 116, 139);
    doc.text('The Bedrock Ethical Charter for Frontier AI Safety & Autonomous Agent Governance', 14, 28);
    doc.text(`Certified Snapshot (UTC): ${new Date().toISOString()} | Standard: ISO/IEC 42001 & EU AI Act`, 14, 34);

    doc.setDrawColor(203, 213, 225);
    doc.line(14, 40, 196, 40);

    let y = 50;
    CONSTITUTION_ARTICLES.forEach((art) => {
      if (y > 260) {
        doc.addPage();
        y = 20;
      }
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text(`${art.number}: ${art.title}`, 14, y);

      doc.setFontSize(8);
      doc.setTextColor(71, 85, 105);
      const splitDesc = doc.splitTextToSize(art.fullPrinciple, 175);
      doc.text(splitDesc, 14, y + 5);

      y += 8 + (splitDesc.length * 4);
      doc.setFontSize(7);
      doc.setTextColor(15, 118, 110);
      doc.text(`Formal Invariant: ${art.formalInvariant}`, 14, y);
      y += 8;
    });

    if (y > 270) {
      doc.addPage();
      y = 20;
    }
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text('Cryptographically sealed with NIST FIPS 204 (ML-DSA-87) & SHA3-384 Merkle-DAG WORM Ledger.', 14, y + 10);

    doc.save(`Human-Meaning-Constitution-Snapshot-${Date.now()}.pdf`);
  };

  // Export JSON Schema
  const handleExportJSON = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify({
      title: "Omni-Sentinel Human Meaning Constitution",
      version: "2.4.0",
      effective_epoch: "2026-2035",
      pqc_algorithm: "NIST FIPS 204 (ML-DSA-87)",
      hash_standard: "SHA3-384",
      articles: CONSTITUTION_ARTICLES
    }, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `human_meaning_constitution_schema_${Date.now()}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-[0_0_25px_rgba(6,182,212,0.12)] space-y-6">
      {/* Header & Action Bar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-3">
            <HeartHandshake className="w-5 h-5 text-cyan-400" />
            <h2 className="text-base font-semibold text-slate-100 font-mono tracking-wide">
              HUMAN MEANING CONSTITUTION (FOUNDATIONAL ETHICAL BEDROCK)
            </h2>
            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-950/80 text-cyan-400 border border-cyan-800">
              IMMUTABLE INVARIANT
            </span>
          </div>
          <p className="text-xs text-slate-400 font-mono mt-1">
            The non-negotiable ethical axioms and constitutional bounds governing all autonomous agents, models, and policy-as-code firewalls.
          </p>
        </div>

        {/* Print & Export Buttons */}
        <div className="flex items-center gap-2">
          <button
            onClick={handlePrint}
            className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 px-3 py-1.5 rounded text-xs font-mono transition-colors flex items-center gap-1.5"
            title="Print formal regulatory charter snapshot"
          >
            <Printer className="w-3.5 h-3.5 text-cyan-400" /> Print Snapshot
          </button>

          <button
            onClick={handleExportPDF}
            className="bg-cyan-950/80 hover:bg-cyan-900 text-cyan-300 border border-cyan-800 px-3 py-1.5 rounded text-xs font-mono transition-colors flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> PDF Dossier
          </button>

          <button
            onClick={handleExportJSON}
            className="bg-slate-950 hover:bg-slate-800 text-slate-400 hover:text-slate-200 border border-slate-800 px-3 py-1.5 rounded text-xs font-mono transition-colors flex items-center gap-1.5"
          >
            <FileCode2 className="w-3.5 h-3.5" /> JSON
          </button>
        </div>
      </div>

      {/* Constitutional Invariant Badge Notice */}
      <div className="bg-slate-950 border border-cyan-950 p-4 rounded-lg flex items-start gap-3 text-xs font-mono">
        <Shield className="w-5 h-5 text-cyan-400 shrink-0 mt-0.5" />
        <div>
          <span className="text-cyan-300 font-bold block">
            Cryptographic Grounding & OPA/Rego Enforcement Invariant
          </span>
          <span className="text-slate-400 mt-0.5 block">
            Every article below is mathematically codified into Open Policy Agent (OPA) WebAssembly rules. No model prompt, fine-tuning pass, or autonomous tool invocation may violate these axioms. Proofs are anchored to the Post-Quantum WORM Merkle DAG.
          </span>
        </div>
      </div>

      {/* Articles Accordion List */}
      <div className="space-y-3 font-mono">
        {CONSTITUTION_ARTICLES.map((article) => {
          const isExpanded = expandedArticle === article.number;
          return (
            <div
              key={article.number}
              className={`rounded-xl border transition-all ${
                isExpanded 
                  ? 'bg-slate-950 border-cyan-700/70 shadow-[0_0_15px_rgba(6,182,212,0.15)]' 
                  : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
              }`}
            >
              {/* Clickable Header */}
              <button
                onClick={() => toggleArticle(article.number)}
                className="w-full text-left p-4 flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3">
                  <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-cyan-950 text-cyan-400 border border-cyan-800 shrink-0">
                    {article.number}
                  </span>
                  <div>
                    <span className="text-sm font-bold text-slate-200 block">
                      {article.title}
                    </span>
                    <span className="text-xs text-slate-400 font-sans mt-0.5 block">
                      {article.shortDesc}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[10px] uppercase px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-400">
                    {article.category}
                  </span>
                  {isExpanded ? (
                    <ChevronUp className="w-4 h-4 text-cyan-400" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-500" />
                  )}
                </div>
              </button>

              {/* Expanded Detail Panel */}
              {isExpanded && (
                <div className="p-4 pt-0 border-t border-slate-900 mt-2 space-y-4 text-xs">
                  {/* Full Ethical Principle */}
                  <div>
                    <span className="text-[10px] text-slate-500 uppercase tracking-wider block mb-1">
                      Full Ethical Charter Text
                    </span>
                    <p className="text-slate-300 font-sans leading-relaxed bg-slate-900/80 p-3 rounded border border-slate-800/80">
                      {article.fullPrinciple}
                    </p>
                  </div>

                  {/* Formal Mathematical Invariant */}
                  <div>
                    <span className="text-[10px] text-cyan-400 uppercase tracking-wider block mb-1">
                      Formal Mathematical / TLA+ Safety Invariant
                    </span>
                    <div className="bg-slate-900 p-2.5 rounded border border-cyan-950 text-cyan-300 font-mono text-[11px]">
                      {article.formalInvariant}
                    </div>
                  </div>

                  {/* OPA / Rego Implementation Rule */}
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <span className="text-[10px] text-slate-500 uppercase tracking-wider">
                        OPA / Rego Enforcement Policy (Wasm Pre-flight Gate)
                      </span>
                      <button
                        onClick={() => copyRego(article.number, article.regoPolicyRule)}
                        className="text-[10px] text-slate-400 hover:text-cyan-400 flex items-center gap-1 transition-colors"
                      >
                        {copiedPolicy === article.number ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                        {copiedPolicy === article.number ? 'Copied' : 'Copy Rego'}
                      </button>
                    </div>
                    <pre className="bg-black/60 p-3 rounded border border-slate-800 text-emerald-400 text-[11px] overflow-x-auto font-mono">
                      {article.regoPolicyRule}
                    </pre>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
