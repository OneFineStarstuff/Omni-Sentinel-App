import React, { useMemo, useState } from 'react';
import { ShieldAlert, ShieldCheck, Info, Ban, Tags } from 'lucide-react';

export type EUAIActRiskTier =
  | 'PROHIBITED'
  | 'HIGH_RISK'
  | 'LIMITED_RISK'
  | 'MINIMAL_RISK';

export interface ClassifiedAssetInput {
  id: string;
  name: string;
  assetType: 'STACK_COMPONENT' | 'DATASET' | 'MODEL_ROUTER';
  domainContext: string;
  hasBiometricCategorization?: boolean;
  hasSubliminalManipulation?: boolean;
  impactsCriticalInfrastructureOrFinance?: boolean;
  isGpaiSystemicRisk?: boolean;
  interactsWithHumansOrGeneratesSyntheticContent?: boolean;
}

export interface AIActClassificationResult {
  tier: EUAIActRiskTier;
  label: 'Prohibited' | 'High Risk' | 'Limited Risk' | 'Minimal Risk';
  articleCitation: string;
  rationale: string;
}

export function classifyAiActRisk(asset: ClassifiedAssetInput): AIActClassificationResult {
  if (asset.hasBiometricCategorization || asset.hasSubliminalManipulation) {
    return {
      tier: 'PROHIBITED',
      label: 'Prohibited',
      articleCitation: 'Reg. (EU) 2024/1689 Art. 5',
      rationale: 'Matches prohibited manipulative/biometric categorization criteria; hard OPA/SCRAM block required.',
    };
  }
  if (asset.impactsCriticalInfrastructureOrFinance || asset.isGpaiSystemicRisk) {
    return {
      tier: 'HIGH_RISK',
      label: 'High Risk',
      articleCitation: asset.isGpaiSystemicRisk
        ? 'Art. 6 / Annex III & Art. 51–55 (GPAI-SR)'
        : 'Reg. (EU) 2024/1689 Art. 6(2) & Annex III',
      rationale: 'Governs G-SIFI financial contagion, safety-critical infrastructure, or frontier GPAI systemic risk (>10^25 FLOPs).',
    };
  }
  if (asset.interactsWithHumansOrGeneratesSyntheticContent) {
    return {
      tier: 'LIMITED_RISK',
      label: 'Limited Risk',
      articleCitation: 'Reg. (EU) 2024/1689 Art. 50',
      rationale: 'Requires explicit human-facing AI transparency disclosure and synthetic provenance watermarking.',
    };
  }
  return {
    tier: 'MINIMAL_RISK',
    label: 'Minimal Risk',
    articleCitation: 'Recital 69 / Voluntary Codes of Conduct',
    rationale: 'Internal infrastructure utility with zero regulated autonomous impact.',
  };
}

interface AIActClassificationTagProps {
  classification: AIActClassificationResult;
  compact?: boolean;
}

export const AIActClassificationTag: React.FC<AIActClassificationTagProps> = ({
  classification,
  compact = false,
}) => {
  const styleMap: Record<EUAIActRiskTier, string> = {
    PROHIBITED: 'bg-rose-950/90 text-rose-300 border-rose-500/70',
    HIGH_RISK: 'bg-amber-950/80 text-amber-300 border-amber-500/70',
    LIMITED_RISK: 'bg-cyan-950/80 text-cyan-300 border-cyan-500/70',
    MINIMAL_RISK: 'bg-emerald-950/80 text-emerald-300 border-emerald-500/70',
  };

  const Icon =
    classification.tier === 'PROHIBITED'
      ? Ban
      : classification.tier === 'HIGH_RISK'
      ? ShieldAlert
      : classification.tier === 'LIMITED_RISK'
      ? Info
      : ShieldCheck;

  return (
    <span
      data-testid={`ai-act-tag-${classification.tier.toLowerCase()}`}
      title={`${classification.articleCitation}: ${classification.rationale}`}
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border font-mono text-[10px] font-bold uppercase tracking-wide ${styleMap[classification.tier]}`}
    >
      <Icon className="w-3 h-3 shrink-0" />
      <span>EU AI Act: {classification.label}</span>
      {!compact && <span className="opacity-75 font-normal">({classification.articleCitation})</span>}
    </span>
  );
};

const GOVERNANCE_STACK_ASSETS: ClassifiedAssetInput[] = [
  {
    id: 'STK-OMNI-CORE',
    name: 'Omni-Sentinel Core (v12.4.0)',
    assetType: 'STACK_COMPONENT',
    domainContext: 'Planetary SDT simulation, SCRAM safety interlocks & Annex IV OSCAL plane',
    impactsCriticalInfrastructureOrFinance: true,
    isGpaiSystemicRisk: true,
  },
  {
    id: 'STK-STAR-MOE',
    name: 'StaR-MoE Router (v3.1.2-beta)',
    assetType: 'MODEL_ROUTER',
    domainContext: '128-expert foundation model routing (84B tok/s) with systemic alignment bounds',
    impactsCriticalInfrastructureOrFinance: true,
    isGpaiSystemicRisk: true,
  },
  {
    id: 'STK-CONTAINMENT',
    name: 'Containment Ring (v9.0.1)',
    assetType: 'STACK_COMPONENT',
    domainContext: 'Zero-trust AGI/ASI cgroup isolation & emergency kill-switch topology',
    impactsCriticalInfrastructureOrFinance: true,
  },
  {
    id: 'DS-RAG-G_SIFI',
    name: 'RAG Supervisory Financial Corpus (HNSW-04)',
    assetType: 'DATASET',
    domainContext: 'EU DORA / Basel IV stress telemetry & credit-scoring compliance documents',
    impactsCriticalInfrastructureOrFinance: true,
  },
  {
    id: 'STK-VOICE-CMD',
    name: 'Hands-Free Watchstander Assistant & Persona UI',
    assetType: 'STACK_COMPONENT',
    domainContext: 'Conversational supervisory briefing synthesizer & synthetic report audio readout',
    interactsWithHumansOrGeneratesSyntheticContent: true,
  },
  {
    id: 'DS-SUBLIMINAL-PROBE',
    name: 'Red-Team Prohibited Behavioral Canary (Quarantined)',
    assetType: 'DATASET',
    domainContext: 'Adversarial benchmark verifying OPA rejection of Art. 5 manipulative prompts',
    hasSubliminalManipulation: true,
  },
];

export const AIActClassificationRegistryPanel: React.FC = () => {
  const [tierFilter, setTierFilter] = useState<'ALL' | EUAIActRiskTier>('ALL');

  const classified = useMemo(
    () =>
      GOVERNANCE_STACK_ASSETS.map((asset) => ({
        asset,
        result: classifyAiActRisk(asset),
      })),
    []
  );

  const visible = classified.filter(
    (entry) => tierFilter === 'ALL' || entry.result.tier === tierFilter
  );

  return (
    <div
      data-testid="ai-act-classification-registry"
      className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <h2 className="text-cyan-400 font-mono text-sm uppercase font-bold flex items-center gap-2">
            <Tags className="w-4 h-4" /> Automated EU AI Act (Reg. 2024/1689) Risk Classification Tags
          </h2>
          <p className="text-xs font-mono text-slate-400 mt-1">
            Automatically classifies Governance Stack components, model routers, and datasets into Prohibited, High Risk, Limited Risk, or Minimal Risk tiers.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
          {(['ALL', 'PROHIBITED', 'HIGH_RISK', 'LIMITED_RISK'] as const).map((tier) => (
            <button
              key={tier}
              type="button"
              onClick={() => setTierFilter(tier)}
              className={`px-2.5 py-1 rounded border transition-colors ${
                tierFilter === tier
                  ? 'bg-cyan-950 text-cyan-300 border-cyan-500 font-bold'
                  : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
            >
              {tier.replace('_', ' ')}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 font-mono text-xs">
        {visible.map(({ asset, result }) => (
          <div
            key={asset.id}
            className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-slate-100">{asset.name}</span>
              <AIActClassificationTag classification={result} compact />
            </div>
            <div className="text-[11px] text-indigo-300">
              {asset.assetType} • {result.articleCitation}
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">{asset.domainContext}</p>
            <div className="text-[10px] text-slate-300 pt-1.5 border-t border-slate-900">
              Rule Basis: {result.rationale}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
