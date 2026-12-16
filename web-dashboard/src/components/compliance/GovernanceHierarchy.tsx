import React, { useState } from 'react';
import {
  GitBranch,
  ChevronRight,
  ChevronDown,
  Globe,
  Building,
  Shield,
  FileText,
  Search,
  ExternalLink,
  Layers,
  CheckCircle2,
  AlertTriangle
} from 'lucide-react';
import { useToast } from '../ui/Toast';

export interface GovernanceNode {
  id: string;
  name: string;
  type: 'JURISDICTION' | 'REGULATOR' | 'FRAMEWORK' | 'CONTROL_STACK' | 'ENCLAVE_CLUSTER';
  code: string;
  status: 'ACTIVE' | 'SUPERVISED' | 'EVALUATING';
  complianceRate: string;
  description: string;
  children?: GovernanceNode[];
}

const GOVERNANCE_TREE: GovernanceNode[] = [
  {
    id: 'jur-global-gien',
    name: 'GIEN Planetary & Multiversal Accord (CFE-1.0 / Protocol SGR-028)',
    type: 'JURISDICTION',
    code: 'GIEN-GLOBAL',
    status: 'ACTIVE',
    complianceRate: '100.0%',
    description: 'Supreme constitutional treaty establishing existential invariants, zero-trust containment, and post-quantum immutable ledgers.',
    children: [
      {
        id: 'reg-interstellar',
        name: 'GIEN Interstellar Supervisory Council',
        type: 'REGULATOR',
        code: 'GISC-01',
        status: 'ACTIVE',
        complianceRate: '100.0%',
        description: 'Planetary watchstander college overseeing autonomous kernel containment and existential rupture limits.',
        children: [
          {
            id: 'fw-sgr028',
            name: 'Protocol SGR-028 (Planetary Containment)',
            type: 'FRAMEWORK',
            code: 'SGR-028',
            status: 'ACTIVE',
            complianceRate: '100.0%',
            description: 'Enforces p(doom)_kernel <= 0.050% and FIPS 204 ML-DSA-87 emergency kill-switch hardware signals.',
            children: [
              {
                id: 'stk-uscp',
                name: 'Unified Supervisory Control Plane v3.0',
                type: 'CONTROL_STACK',
                code: 'USCP-v3',
                status: 'ACTIVE',
                complianceRate: '100.0%',
                description: 'Autonomous control plane monitoring 14,892 confidential RTEE nodes.'
              }
            ]
          }
        ]
      }
    ]
  },
  {
    id: 'jur-eu',
    name: 'European Union Regulatory Sphere',
    type: 'JURISDICTION',
    code: 'EU-JUR',
    status: 'ACTIVE',
    complianceRate: '98.4%',
    description: 'Single market risk categorization and digital resilience enforcement.',
    children: [
      {
        id: 'reg-eu-ai-office',
        name: 'EU AI Office & National Competent Authorities',
        type: 'REGULATOR',
        code: 'EU-AIO',
        status: 'ACTIVE',
        complianceRate: '99.1%',
        description: 'Supervises High-Risk AI Systems and General Purpose AI models with systemic risk.',
        children: [
          {
            id: 'fw-eu-ai-act',
            name: 'EU AI Act (Regulation 2024/1689)',
            type: 'FRAMEWORK',
            code: 'EU-AIA',
            status: 'ACTIVE',
            complianceRate: '99.1%',
            description: 'Mandatory technical documentation, Annex IV compliance, post-market monitoring, and S_sys <= 0.350.',
            children: [
              {
                id: 'stk-annex-iv',
                name: 'Annex IV Automated Dossier Engine',
                type: 'CONTROL_STACK',
                code: 'OSCAL-AIA',
                status: 'ACTIVE',
                complianceRate: '100.0%',
                description: 'Continuous OSCAL 1.1.2 compliance-as-code generator.'
              }
            ]
          },
          {
            id: 'fw-dora',
            name: 'DORA (Regulation 2022/2554)',
            type: 'FRAMEWORK',
            code: 'EU-DORA',
            status: 'ACTIVE',
            complianceRate: '96.2%',
            description: 'Digital operational resilience, third-party ICT risk, and 99.9% RTEE enclave attestation density.',
            children: [
              {
                id: 'stk-rtee-mesh',
                name: 'Confidential RTEE Mesh Enclave',
                type: 'ENCLAVE_CLUSTER',
                code: 'RTEE-EU-01',
                status: 'ACTIVE',
                complianceRate: '98.7%',
                description: 'AMD SEV-SNP confidential virtual machines with continuous vTPM measurements.'
              }
            ]
          }
        ]
      }
    ]
  },
  {
    id: 'jur-us',
    name: 'United States Federal Regulatory Sphere',
    type: 'JURISDICTION',
    code: 'US-FED-JUR',
    status: 'ACTIVE',
    complianceRate: '97.8%',
    description: 'Decentralized federal framework spanning NIST safety profiles, SEC immutability, and prudential banking guidance.',
    children: [
      {
        id: 'reg-nist-aisi',
        name: 'NIST AI Safety Institute (NIST-AISI)',
        type: 'REGULATOR',
        code: 'NIST-AISI',
        status: 'ACTIVE',
        complianceRate: '99.4%',
        description: 'Frontier AI safety evaluation, red-teaming guidance, and systemic risk benchmarks.',
        children: [
          {
            id: 'fw-nist-rmf',
            name: 'NIST AI RMF 1.0 & NIST AI 600-1',
            type: 'FRAMEWORK',
            code: 'NIST-600',
            status: 'ACTIVE',
            complianceRate: '99.4%',
            description: 'Govern, Map, Measure, Manage functions for generative AI and dual-use frontier foundation models.'
          }
        ]
      },
      {
        id: 'reg-sec',
        name: 'Securities and Exchange Commission (SEC)',
        type: 'REGULATOR',
        code: 'US-SEC',
        status: 'ACTIVE',
        complianceRate: '100.0%',
        description: 'Market integrity, algorithmic broker-dealer compliance, and electronic records retention.',
        children: [
          {
            id: 'fw-sec-17a4',
            name: 'SEC Rule 17a-4(f) WORM Retention',
            type: 'FRAMEWORK',
            code: 'SEC-17A-4',
            status: 'ACTIVE',
            complianceRate: '100.0%',
            description: '10-Year non-rewriteable, non-erasable (WORM) audit ledger with post-quantum digital signatures.'
          }
        ]
      }
    ]
  }
];

export const GovernanceHierarchy: React.FC = () => {
  const [expandedNodes, setExpandedNodes] = useState<Record<string, boolean>>({
    'jur-global-gien': true,
    'reg-interstellar': true,
    'jur-eu': true,
    'reg-eu-ai-office': true,
    'jur-us': true
  });
  const [selectedNode, setSelectedNode] = useState<GovernanceNode>(GOVERNANCE_TREE[0]);
  const [searchQuery, setSearchQuery] = useState('');
  const { showToast } = useToast();

  const toggleNode = (id: string) => {
    setExpandedNodes(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const renderTreeItem = (node: GovernanceNode, depth = 0) => {
    const isExpanded = !!expandedNodes[node.id];
    const hasChildren = node.children && node.children.length > 0;
    const isSelected = selectedNode.id === node.id;

    return (
      <div key={node.id} className="select-none">
        <div
          onClick={() => {
            setSelectedNode(node);
            if (hasChildren) toggleNode(node.id);
          }}
          className={`flex items-center gap-2 py-1.5 px-2.5 rounded-lg cursor-pointer transition-colors ${
            isSelected
              ? 'bg-cyan-950 text-cyan-300 font-bold border border-cyan-800'
              : 'hover:bg-slate-950 text-slate-300'
          }`}
          style={{ paddingLeft: `${depth * 18 + 10}px` }}
        >
          {hasChildren ? (
            isExpanded ? <ChevronDown className="w-3.5 h-3.5 text-cyan-400 shrink-0" /> : <ChevronRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
          ) : (
            <span className="w-3.5 h-3.5 inline-block shrink-0" />
          )}

          <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-slate-800 text-slate-400 shrink-0">
            {node.type.slice(0, 3)}
          </span>

          <span className="text-xs truncate font-mono">{node.name}</span>

          <span className="ml-auto text-[10px] font-mono text-emerald-400 font-bold shrink-0">
            {node.complianceRate}
          </span>
        </div>

        {hasChildren && isExpanded && (
          <div className="border-l border-slate-800 ml-4 pl-1">
            {node.children!.map(child => renderTreeItem(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 mb-6 font-mono text-xs">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <GitBranch className="w-5 h-5 text-cyan-400" />
            <h2 className="text-sm font-bold uppercase text-white tracking-wider">
              Governance Hierarchy & Tree-Based Jurisdiction Explorer
            </h2>
            <span className="text-[10px] px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800">
              Multi-Jurisdictional Tree
            </span>
          </div>
          <p className="text-slate-400 text-xs mt-1">
            Hierarchical drilldown from global and interstellar treaties (CFE-1.0 / Protocol SGR-028) down to regional supervisory authorities, statutory frameworks, and running RTEE control stacks.
          </p>
        </div>
      </div>

      {/* Split View: Tree Navigator + Selected Node Details */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-4">
        {/* Tree Navigator (2 cols) */}
        <div className="lg:col-span-2 bg-slate-950 border border-slate-800 rounded-lg p-3 max-h-[420px] overflow-y-auto space-y-1">
          {GOVERNANCE_TREE.map(node => renderTreeItem(node, 0))}
        </div>

        {/* Selected Node Inspector (1 col) */}
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="pb-2 border-b border-slate-800">
              <div className="text-cyan-400 text-[10px] uppercase font-bold tracking-wider">
                {selectedNode.type} SPECIFICATION
              </div>
              <h3 className="text-sm font-bold text-white mt-0.5">{selectedNode.name}</h3>
              <div className="text-[10px] text-slate-500 mt-0.5">Code: {selectedNode.code}</div>
            </div>

            <div className="space-y-2 text-[11px]">
              <div>
                <span className="text-slate-500 text-[10px] uppercase block">Compliance Attestation</span>
                <span className="text-emerald-400 font-bold text-sm">{selectedNode.complianceRate} Satisfied</span>
              </div>

              <div>
                <span className="text-slate-500 text-[10px] uppercase block">Operational Status</span>
                <span className="text-cyan-300 font-bold">{selectedNode.status}</span>
              </div>

              <div>
                <span className="text-slate-500 text-[10px] uppercase block">Scope & Mandate</span>
                <p className="text-slate-300 text-[10px] bg-slate-900 p-2 rounded leading-relaxed border border-slate-800">
                  {selectedNode.description}
                </p>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-800 mt-4">
            <button
              onClick={() => {
                showToast(`Generating jurisdictional audit dossier for ${selectedNode.name}...`, {
                  title: 'Dossier Dispatch',
                  variant: 'SUCCESS'
                });
              }}
              className="w-full py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded font-bold text-xs transition-colors flex items-center justify-center gap-1.5 shadow-sm"
            >
              <FileText className="w-3.5 h-3.5" />
              GENERATE JURISDICTION AUDIT
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
