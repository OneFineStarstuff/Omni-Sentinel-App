import React, { useMemo, useRef, useState } from 'react';
import Ajv, { ErrorObject } from 'ajv';
import addFormats from 'ajv-formats';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileCode2,
  FileUp,
  Info,
  RotateCcw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { StatusBadge } from '../ui/StatusBadge';
import { useToast } from '../ui/Toast';

// Embedded OSCAL 1.1.2 / 1.2.3 System Security Plan (SSP) Draft-07 Schema for Local Ajv Validation
const OSCAL_1_1_2_SSP_SCHEMA = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  title: 'NIST OSCAL 1.1.2 / 1.2.3 System Security Plan Schema (GIEN Validator Profile)',
  type: 'object',
  required: ['system-security-plan'],
  additionalProperties: false,
  properties: {
    'system-security-plan': {
      type: 'object',
      required: [
        'uuid',
        'metadata',
        'import-profile',
        'system-characteristics',
        'system-implementation',
        'control-implementation',
      ],
      properties: {
        uuid: {
          type: 'string',
          pattern:
            '^[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[45][0-9A-Fa-f]{3}-[89ABab][0-9A-Fa-f]{3}-[0-9A-Fa-f]{12}$',
        },
        metadata: {
          type: 'object',
          required: ['title', 'last-modified', 'version', 'oscal-version'],
          properties: {
            title: { type: 'string', minLength: 3 },
            'last-modified': { type: 'string', format: 'date-time' },
            version: { type: 'string', minLength: 1 },
            'oscal-version': {
              type: 'string',
              pattern: '^(1\\.1\\.(0|1|2)|1\\.2\\.(0|1|2|3))$',
            },
            parties: {
              type: 'array',
              items: {
                type: 'object',
                required: ['uuid', 'type', 'name'],
                properties: {
                  uuid: { type: 'string' },
                  type: { type: 'string', enum: ['organization', 'person'] },
                  name: { type: 'string' },
                },
              },
            },
          },
        },
        'import-profile': {
          type: 'object',
          required: ['href'],
          properties: {
            href: { type: 'string', minLength: 3 },
          },
        },
        'system-characteristics': {
          type: 'object',
          required: [
            'system-ids',
            'system-name',
            'description',
            'security-sensitivity-level',
            'system-information',
            'status',
            'authorization-boundary',
          ],
          properties: {
            'system-ids': {
              type: 'array',
              minItems: 1,
              items: {
                type: 'object',
                required: ['id'],
                properties: {
                  'identifier-type': { type: 'string' },
                  id: { type: 'string', minLength: 2 },
                },
              },
            },
            'system-name': { type: 'string', minLength: 2 },
            description: { type: 'string', minLength: 5 },
            'security-sensitivity-level': {
              type: 'string',
              enum: ['low', 'moderate', 'high', 'treaty-grade-high-assurance'],
            },
            'system-information': {
              type: 'object',
              required: ['information-types'],
              properties: {
                'information-types': {
                  type: 'array',
                  minItems: 1,
                  items: {
                    type: 'object',
                    required: ['title', 'description'],
                    properties: {
                      uuid: { type: 'string' },
                      title: { type: 'string' },
                      description: { type: 'string' },
                    },
                  },
                },
              },
            },
            status: {
              type: 'object',
              required: ['state'],
              properties: {
                state: {
                  type: 'string',
                  enum: ['operational', 'under-development', 'under-major-modification', 'disposition', 'other'],
                },
              },
            },
            'authorization-boundary': {
              type: 'object',
              required: ['description'],
              properties: {
                description: { type: 'string', minLength: 5 },
              },
            },
          },
        },
        'system-implementation': {
          type: 'object',
          required: ['users', 'components'],
          properties: {
            users: {
              type: 'array',
              minItems: 1,
              items: {
                type: 'object',
                required: ['uuid'],
                properties: {
                  uuid: { type: 'string' },
                  title: { type: 'string' },
                },
              },
            },
            components: {
              type: 'array',
              minItems: 1,
              items: {
                type: 'object',
                required: ['uuid', 'type', 'title', 'description', 'status'],
                properties: {
                  uuid: { type: 'string' },
                  type: { type: 'string' },
                  title: { type: 'string' },
                  description: { type: 'string' },
                  status: {
                    type: 'object',
                    required: ['state'],
                    properties: {
                      state: {
                        type: 'string',
                        enum: ['under-development', 'operational', 'disposition', 'other'],
                      },
                    },
                  },
                },
              },
            },
          },
        },
        'control-implementation': {
          type: 'object',
          required: ['description', 'implemented-requirements'],
          properties: {
            description: { type: 'string', minLength: 5 },
            'implemented-requirements': {
              type: 'array',
              minItems: 1,
              items: {
                type: 'object',
                required: ['uuid', 'control-id'],
                properties: {
                  uuid: { type: 'string' },
                  'control-id': { type: 'string', minLength: 2 },
                  remarks: { type: 'string' },
                },
              },
            },
          },
        },
      },
    },
  },
};

const VALID_SAMPLE_SSP = {
  'system-security-plan': {
    uuid: '7f9a8c12-4d3e-4b91-9a10-0018492045ff',
    metadata: {
      title: 'GIEN / Omni-Sentinel v2.4 Planetary Governance Mesh SSP',
      'last-modified': '2026-11-21T09:00:00Z',
      version: '2.4.12',
      'oscal-version': '1.2.3',
      parties: [
        {
          uuid: '11111111-2222-4333-8444-555555555555',
          type: 'organization',
          name: 'GIEN Supervisory & DevSecOps College',
        },
      ],
    },
    'import-profile': {
      href: 'https://raw.githubusercontent.com/usnistgov/oscal-content/main/nist.gov/SP800-53/rev5/json/NIST_SP-800-53_rev5_HIGH-baseline_profile.json',
    },
    'system-characteristics': {
      'system-ids': [
        {
          'identifier-type': 'https://ietf.org/rfc/rfc4122',
          id: 'gien-omni-sentinel-v2.4',
        },
      ],
      'system-name': 'Omni-Sentinel Enterprise AI Governance Stack v2.4',
      description:
        'Hardware-attested AI containment, zkML verifier, and PQC WORM ledger aligned to EU AI Act, DORA, GDPR, and NIS2.',
      'security-sensitivity-level': 'treaty-grade-high-assurance',
      'system-information': {
        'information-types': [
          {
            uuid: '22222222-3333-4444-8555-666666666666',
            title: 'Systemic Risk & Cryptographic Audit Telemetry',
            description: 'S_sys, G-SRI, C-SRI, p(doom), and ML-DSA-87 Merkle-DAG receipts.',
          },
        ],
      },
      status: { state: 'operational' },
      'authorization-boundary': {
        description:
          '48 RTEE/SEV-SNP/TDX enclaves across 14 Kubernetes zero-trust clusters bounded by OPA-Rego and Tier-1 SCRAM interlocks.',
      },
    },
    'system-implementation': {
      users: [
        {
          uuid: '33333333-4444-4555-8666-777777777777',
          title: 'Supervisory Regulator / EU AI Office Auditor',
        },
      ],
      components: [
        {
          uuid: '44444444-5555-4666-8777-888888888888',
          type: 'software',
          title: 'PQC WORM Merkle-DAG Logger (pqc_worm_logger.py)',
          description: 'Commits NIST FIPS 203/204/205 signed audit batches to AWS S3 Object Lock COMPLIANCE mode.',
          status: { state: 'operational' },
        },
        {
          uuid: '55555555-6666-4777-8888-999999999999',
          type: 'validation',
          title: 'zkML Multi-Prover Pipeline (Groth16 / HyperNova / Plonky3)',
          description: 'Generates cryptographic proofs of fairness, routing stability, and invariant compliance.',
          status: { state: 'operational' },
        },
      ],
    },
    'control-implementation': {
      description: 'GIEN Control Domains CD-01 through CD-10 continuous OSCAL 1.1.2 control bindings.',
      'implemented-requirements': [
        {
          uuid: '66666666-7777-4888-8999-aaaaaaaaaaaa',
          'control-id': 'GIEN-CD-01-CONSTITUTIONAL',
          remarks: 'CFE-1.0 CI-001 through CI-024 proved via Apalache v0.45 & TLC v2.18.',
        },
        {
          uuid: '77777777-8888-4999-8aaa-bbbbbbbbbbbb',
          'control-id': 'EU-DORA-ART-17-INCIDENT-SLA',
          remarks: 'Mean failover RTO 14.2m (< 30m); 4-hour ESA initial notification 100%.',
        },
        {
          uuid: '88888888-9999-4aaa-8bbb-cccccccccccc',
          'control-id': 'EU-AI-ACT-ART-51-SYS-RISK',
          remarks: 'S_sys = 0.284 (< 0.350), p(doom)_kernel = 0.000038 (< 0.0001).',
        },
      ],
    },
  },
};

const DRIFTED_INVALID_SAMPLE_SSP = {
  'system-security-plan': {
    uuid: 'not-a-valid-uuid-v4',
    metadata: {
      title: 'Drifted Unattested SSP Draft',
      'last-modified': 'invalid-timestamp',
      version: '0.9-alpha',
      'oscal-version': '1.0.0',
    },
    'import-profile': {
      href: 'x',
    },
    'system-characteristics': {
      'system-ids': [],
      'system-name': 'Unverified Cluster',
      description: 'Missing boundary & sensitivity compliance fields.',
      'security-sensitivity-level': 'unclassified-invalid',
      'system-information': {
        'information-types': [],
      },
      status: { state: 'unknown-state' },
      'authorization-boundary': { description: 'TBD' },
    },
    'system-implementation': {
      users: [],
      components: [],
    },
    'control-implementation': {
      description: 'Partial mapping',
      'implemented-requirements': [],
    },
  },
};

interface ValidationSummary {
  valid: boolean;
  parseError: string | null;
  errors: ErrorObject[];
  fileName: string;
  validatedAtUtc: string;
  systemName: string;
  oscalVersion: string;
  controlCount: number;
  componentCount: number;
  conformancePct: number;
}

export const OSCALValidationTool: React.FC = () => {
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [rawJsonText, setRawJsonText] = useState<string>(() =>
    JSON.stringify(VALID_SAMPLE_SSP, null, 2)
  );
  const [fileName, setFileName] = useState<string>('gien-ssp-v2.4-oscal-1.2.3.json');
  const [isDragging, setIsDragging] = useState(false);
  const [showSchemaTooltip, setShowSchemaTooltip] = useState(false);

  // Local Ajv v8 instance configured once
  const validateSsp = useMemo(() => {
    const ajv = new Ajv({ allErrors: true, verbose: true, strict: false });
    addFormats(ajv);
    return ajv.compile(OSCAL_1_1_2_SSP_SCHEMA);
  }, []);

  const validationResult = useMemo<ValidationSummary>(() => {
    const nowUtc = new Date().toISOString();
    try {
      const parsed = JSON.parse(rawJsonText);
      const isValid = Boolean(validateSsp(parsed));
      const errors = validateSsp.errors ? [...validateSsp.errors] : [];
      const ssp = parsed?.['system-security-plan'];
      const controlCount = Array.isArray(ssp?.['control-implementation']?.['implemented-requirements'])
        ? ssp['control-implementation']['implemented-requirements'].length
        : 0;
      const componentCount = Array.isArray(ssp?.['system-implementation']?.components)
        ? ssp['system-implementation'].components.length
        : 0;
      const conformancePct = isValid
        ? 100
        : Math.max(0, Math.round(100 - Math.min(95, errors.length * 9)));

      return {
        valid: isValid,
        parseError: null,
        errors,
        fileName,
        validatedAtUtc: nowUtc,
        systemName: ssp?.['system-characteristics']?.['system-name'] || 'Unknown SSP System',
        oscalVersion: ssp?.metadata?.['oscal-version'] || 'Unspecified',
        controlCount,
        componentCount,
        conformancePct,
      };
    } catch (err) {
      return {
        valid: false,
        parseError: err instanceof Error ? err.message : 'Invalid JSON payload',
        errors: [],
        fileName,
        validatedAtUtc: nowUtc,
        systemName: 'JSON Syntax Failure',
        oscalVersion: 'N/A',
        controlCount: 0,
        componentCount: 0,
        conformancePct: 0,
      };
    }
  }, [fileName, rawJsonText, validateSsp]);

  const handleFileLoad = async (file: File) => {
    try {
      const text = await file.text();
      setFileName(file.name);
      setRawJsonText(text);
      showToast(`Loaded ${file.name} into local Ajv OSCAL 1.1.2 validator.`, {
        title: 'OSCAL SSP File Loaded',
        variant: 'INFO',
      });
    } catch {
      showToast(`Failed to read uploaded file ${file.name}.`, {
        title: 'File Read Error',
        variant: 'CRITICAL',
      });
    }
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await handleFileLoad(file);
    }
  };

  const handleExportReceipt = () => {
    const receipt = {
      schema: 'gien-oscal-1.1.2-ajv-validation-receipt',
      validator_engine: 'Ajv v8 (Local Browser Enclave Instance)',
      validated_utc: validationResult.validatedAtUtc,
      filename: validationResult.fileName,
      system_name: validationResult.systemName,
      oscal_version: validationResult.oscalVersion,
      schema_valid: validationResult.valid,
      conformance_score_pct: validationResult.conformancePct,
      controls_evaluated: validationResult.controlCount,
      components_evaluated: validationResult.componentCount,
      error_count: validationResult.errors.length,
      errors: validationResult.errors.map((e) => ({
        instancePath: e.instancePath || '/',
        schemaPath: e.schemaPath,
        keyword: e.keyword,
        message: e.message,
      })),
    };
    const blob = new Blob([JSON.stringify(receipt, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `OSCAL-Validation-Receipt-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('Exported Ajv OSCAL 1.1.2 Validation Receipt JSON.', {
      title: 'Validation Receipt Exported',
      variant: validationResult.valid ? 'SUCCESS' : 'WARNING',
    });
  };

  return (
    <section
      aria-label="OSCAL 1.1.2 System Security Plan Local Ajv Validator"
      data-testid="oscal-validation-tool"
      className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5 font-mono text-xs"
    >
      {/* Header */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-cyan-400" />
            <h2 className="text-base font-semibold text-slate-100 tracking-wide uppercase">
              NIST OSCAL 1.2.3 SSP Schema Validation Tool (Local Ajv Engine)
            </h2>
            <span className="text-[10px] px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800">
              Ajv Draft-07 Local Verifier (OSCAL 1.1.2–1.2.3)
            </span>
          </div>
          <p className="text-slate-400 mt-1">
            Upload or inspect NIST OSCAL 1.2.3 System Security Plan (SSP) JSON files locally in-browser using Ajv schema validation with zero external data exfiltration. Hover the upload field to inspect required OSCAL 1.2.3 fields.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setFileName('gien-ssp-v2.4-oscal-1.2.3.json');
              setRawJsonText(JSON.stringify(VALID_SAMPLE_SSP, null, 2));
            }}
            className="px-3 py-1.5 rounded bg-emerald-950/60 hover:bg-emerald-900/70 text-emerald-300 border border-emerald-700/70 transition-colors"
          >
            Load Valid SSP Sample
          </button>
          <button
            type="button"
            onClick={() => {
              setFileName('drifted-ssp-invalid-sample.json');
              setRawJsonText(JSON.stringify(DRIFTED_INVALID_SAMPLE_SSP, null, 2));
            }}
            className="px-3 py-1.5 rounded bg-rose-950/60 hover:bg-rose-900/70 text-rose-300 border border-rose-700/70 transition-colors"
          >
            Load Invalid SSP Sample
          </button>
          <button
            type="button"
            onClick={handleExportReceipt}
            className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-cyan-800 flex items-center gap-1.5 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Ajv Receipt</span>
          </button>
        </div>
      </div>

      {/* Upload Dropzone & Live Validation Status */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div
          className="relative"
          onMouseEnter={() => setShowSchemaTooltip(true)}
          onMouseLeave={() => setShowSchemaTooltip(false)}
        >
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            onFocus={() => setShowSchemaTooltip(true)}
            onBlur={() => setShowSchemaTooltip(false)}
            role="button"
            tabIndex={0}
            aria-describedby="oscal-123-upload-tooltip"
            data-testid="oscal-upload-dropzone"
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
            }}
            className={`h-full border-2 border-dashed rounded-xl p-5 flex flex-col items-center justify-center text-center cursor-pointer transition-colors ${
              isDragging
                ? 'border-cyan-400 bg-cyan-950/30'
                : 'border-slate-700 bg-slate-950 hover:border-cyan-500'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              aria-label="Upload NIST OSCAL 1.2.3 SSP JSON file"
              data-testid="oscal-ssp-file-input"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleFileLoad(file);
                e.target.value = '';
              }}
            />
            <FileUp className="w-7 h-7 text-cyan-400 mb-2" />
            <div className="text-slate-200 font-bold flex items-center gap-1.5">
              <span>Upload NIST OSCAL 1.2.3 SSP JSON</span>
              <Info className="w-3.5 h-3.5 text-cyan-400" />
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              Drag &amp; drop `.json` SSP or click to browse local filesystem
            </div>
            <div className="text-[10px] text-cyan-400/90 mt-1">
              Hover field for NIST OSCAL 1.2.3 schema rules
            </div>
            <div className="text-[10px] text-indigo-300 mt-2 truncate max-w-full">
              Active File: {validationResult.fileName}
            </div>
          </div>

          {showSchemaTooltip && (
            <div
              id="oscal-123-upload-tooltip"
              role="tooltip"
              data-testid="oscal-123-schema-tooltip"
              className="absolute left-0 right-0 lg:w-[440px] z-30 top-full mt-2 bg-slate-950 border border-cyan-500/80 rounded-xl p-4 shadow-2xl shadow-black/80 text-left space-y-2 pointer-events-none"
            >
              <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
                <span className="text-cyan-300 font-bold uppercase text-[11px] flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" />
                  NIST OSCAL 1.2.3 Schema Requirements [REAL STANDARD]
                </span>
                <span className="text-[9px] px-1.5 py-0.5 rounded bg-cyan-950 text-cyan-200 border border-cyan-700">
                  Draft-07 Strict
                </span>
              </div>
              <ul className="space-y-1 text-[10px] text-slate-300 list-disc pl-4 leading-relaxed">
                <li>
                  <code className="text-cyan-300">system-security-plan.uuid</code>: Valid RFC 4122 UUIDv4/5 identifier.
                </li>
                <li>
                  <code className="text-cyan-300">metadata</code>: Requires <code className="text-slate-100">title</code>, ISO-8601 <code className="text-slate-100">last-modified</code>, <code className="text-slate-100">version</code>, and <code className="text-slate-100">oscal-version</code> (<code className="text-emerald-300">&quot;1.2.3&quot;</code> or supported 1.1.0–1.2.3).
                </li>
                <li>
                  <code className="text-cyan-300">import-profile.href</code>: Non-empty URI reference to baseline NIST SP 800-53 / GIEN control profile.
                </li>
                <li>
                  <code className="text-cyan-300">system-characteristics</code>: Requires <code className="text-slate-100">system-ids[]</code>, <code className="text-slate-100">system-name</code>, <code className="text-slate-100">security-sensitivity-level</code>, <code className="text-slate-100">system-information.information-types[]</code>, <code className="text-slate-100">status.state</code>, &amp; <code className="text-slate-100">authorization-boundary</code>.
                </li>
                <li>
                  <code className="text-cyan-300">system-implementation</code> &amp; <code className="text-cyan-300">control-implementation</code>: Non-empty <code className="text-slate-100">users[]</code>, <code className="text-slate-100">components[]</code>, and <code className="text-slate-100">implemented-requirements[]</code> (<code className="text-slate-100">uuid</code> + <code className="text-slate-100">control-id</code>).
                </li>
              </ul>
            </div>
          )}
        </div>

        {/* Status Banner */}
        <motion.div
          key={`${validationResult.valid}-${validationResult.errors.length}`}
          initial={{ opacity: 0.75, scale: 0.99 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.25 }}
          className={`lg:col-span-2 rounded-xl border p-5 flex flex-col justify-between gap-4 ${
            validationResult.valid
              ? 'bg-emerald-950/20 border-emerald-700/70'
              : 'bg-rose-950/25 border-rose-700/70'
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              {validationResult.valid ? (
                <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <XCircle className="w-6 h-6 text-rose-400 shrink-0 mt-0.5" />
              )}
              <div>
                <div className="text-sm font-bold text-slate-100">
                  {validationResult.valid
                    ? 'OSCAL 1.1.2 SYSTEM SECURITY PLAN: SCHEMA VALID'
                    : validationResult.parseError
                      ? 'JSON PARSE ERROR: UNABLE TO PARSE SSP PAYLOAD'
                      : `SCHEMA VALIDATION FAILED (${validationResult.errors.length} AJV ERRORS)`}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  System: <span className="text-slate-200">{validationResult.systemName}</span> • OSCAL Version:{' '}
                  <span className="text-cyan-300">{validationResult.oscalVersion}</span>
                </div>
              </div>
            </div>
            <StatusBadge
              status={validationResult.valid ? 'VERIFIED' : 'CRITICAL'}
              text={validationResult.valid ? 'PASS (100%)' : `${validationResult.conformancePct}% CONFORMANCE`}
              size="sm"
            />
          </div>

          <div className="grid grid-cols-3 gap-3 pt-2 border-t border-slate-800/80">
            <div className="bg-slate-950/80 rounded-lg p-2.5 border border-slate-800">
              <div className="text-[10px] text-slate-500 uppercase">Controls Mapped</div>
              <div className="text-base font-bold text-cyan-300 mt-0.5">
                {validationResult.controlCount}
              </div>
            </div>
            <div className="bg-slate-950/80 rounded-lg p-2.5 border border-slate-800">
              <div className="text-[10px] text-slate-500 uppercase">SSP Components</div>
              <div className="text-base font-bold text-indigo-300 mt-0.5">
                {validationResult.componentCount}
              </div>
            </div>
            <div className="bg-slate-950/80 rounded-lg p-2.5 border border-slate-800">
              <div className="text-[10px] text-slate-500 uppercase">Schema Violations</div>
              <div
                className={`text-base font-bold mt-0.5 ${
                  validationResult.errors.length === 0 && !validationResult.parseError
                    ? 'text-emerald-400'
                    : 'text-rose-400'
                }`}
              >
                {validationResult.parseError ? 'Syntax' : validationResult.errors.length}
              </div>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Editor + Diagnostics Split */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-cyan-300 font-bold uppercase flex items-center gap-1.5">
              <FileCode2 className="w-4 h-4" /> SSP JSON Inspector (Editable)
            </span>
            <button
              type="button"
              onClick={() => {
                setFileName('gien-ssp-v2.4-oscal-1.1.2.json');
                setRawJsonText(JSON.stringify(VALID_SAMPLE_SSP, null, 2));
              }}
              className="text-[10px] text-slate-400 hover:text-slate-200 flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" /> Reset
            </button>
          </div>
          <textarea
            aria-label="OSCAL 1.1.2 SSP JSON Editor"
            data-testid="oscal-ssp-json-editor"
            value={rawJsonText}
            onChange={(e) => setRawJsonText(e.target.value)}
            spellCheck={false}
            className="w-full h-72 bg-slate-900 border border-slate-800 rounded-lg p-3 text-[11px] text-slate-200 font-mono focus:outline-none focus:border-cyan-600 resize-y"
          />
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-2.5 overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-indigo-300 font-bold uppercase flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4" /> Ajv Schema Diagnostics
            </span>
            <span className="text-[10px] text-slate-500">
              {validationResult.errors.length} error(s)
            </span>
          </div>

          <AnimatePresence mode="wait">
            {validationResult.parseError ? (
              <motion.div
                key="parse-err"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="p-4 rounded-lg bg-rose-950/40 border border-rose-800 text-rose-200 text-xs"
              >
                <div className="font-bold uppercase mb-1">JSON Syntax Error</div>
                <div>{validationResult.parseError}</div>
              </motion.div>
            ) : validationResult.valid ? (
              <motion.div
                key="valid-ok"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="h-72 flex flex-col items-center justify-center text-center p-6 rounded-lg bg-emerald-950/15 border border-emerald-900/60"
              >
                <CheckCircle2 className="w-10 h-10 text-emerald-400 mb-2" />
                <div className="text-sm font-bold text-emerald-300">
                  Zero OSCAL 1.1.2 Schema Violations
                </div>
                <p className="text-[11px] text-slate-400 mt-1 max-w-sm">
                  All required SSP sections (`metadata`, `import-profile`, `system-characteristics`, `system-implementation`, and `control-implementation`) passed local Ajv verification.
                </p>
              </motion.div>
            ) : (
              <motion.div
                key="ajv-errors"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="h-72 overflow-y-auto space-y-2 pr-1"
              >
                {validationResult.errors.map((err, index) => (
                  <div
                    key={`${err.instancePath}-${err.keyword}-${index}`}
                    className="p-3 rounded-lg bg-rose-950/30 border border-rose-800/70 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-rose-300 font-bold break-all">
                        {err.instancePath || '/'}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-rose-900/70 text-rose-200 text-[9px] uppercase">
                        {err.keyword}
                      </span>
                    </div>
                    <div className="text-slate-200 text-[11px]">{err.message}</div>
                    <div className="text-[10px] text-slate-500 truncate">
                      Schema: {err.schemaPath}
                    </div>
                  </div>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
};
