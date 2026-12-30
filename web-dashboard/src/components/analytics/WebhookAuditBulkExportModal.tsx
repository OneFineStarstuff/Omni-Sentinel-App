import React, { useMemo, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { Download, FileJson, FileSpreadsheet, X } from 'lucide-react';
import type { WebhookAuditLogEntry } from '../../services/firestoreWebhookAuditService';
import { downloadBlob, escapeCsvField } from './gsri-monitor/exportUtils';

interface WebhookAuditBulkExportModalProps {
  open: boolean;
  allLogs: WebhookAuditLogEntry[];
  filteredLogs: WebhookAuditLogEntry[];
  selectedLogs: WebhookAuditLogEntry[];
  onClose: () => void;
  onExported: (message: string) => void;
}

type ExportScope = 'SELECTED' | 'FILTERED' | 'ALL';
type ExportFormat = 'CSV' | 'JSON';

export const WebhookAuditBulkExportModal: React.FC<WebhookAuditBulkExportModalProps> = ({
  open,
  allLogs,
  filteredLogs,
  selectedLogs,
  onClose,
  onExported,
}) => {
  const [scope, setScope] = useState<ExportScope>(
    selectedLogs.length > 0 ? 'SELECTED' : 'FILTERED'
  );
  const [format, setFormat] = useState<ExportFormat>('CSV');
  const [prettyJson, setPrettyJson] = useState(true);
  const [includeCore, setIncludeCore] = useState(true);
  const [includeMetrics, setIncludeMetrics] = useState(true);
  const [includeProofs, setIncludeProofs] = useState(true);
  const [includeHeaders, setIncludeHeaders] = useState(false);
  const [includePayload, setIncludePayload] = useState(true);

  const recordsToExport = useMemo(() => {
    if (scope === 'SELECTED' && selectedLogs.length > 0) return selectedLogs;
    if (scope === 'ALL') return allLogs;
    return filteredLogs;
  }, [scope, selectedLogs, filteredLogs, allLogs]);

  const buildCsvContent = () => {
    const columns: { header: string; get: (l: WebhookAuditLogEntry) => unknown }[] = [];
    if (includeCore) {
      columns.push(
        { header: 'id', get: (l) => l.id },
        { header: 'timestamp_utc', get: (l) => l.timestampUtc },
        { header: 'delivery_id', get: (l) => l.deliveryId },
        { header: 'entry_type', get: (l) => l.entryType },
        { header: 'destination_kind', get: (l) => l.destinationKind },
        { header: 'event_type', get: (l) => l.eventType },
        { header: 'delivery_status', get: (l) => l.deliveryStatus }
      );
    }
    if (includeMetrics) {
      columns.push(
        { header: 'http_status', get: (l) => l.httpStatus },
        { header: 'latency_ms', get: (l) => l.latencyMs },
        {
          header: 'payload_bytes',
          get: (l) => new TextEncoder().encode(l.requestPayloadJson || '').length,
        },
        { header: 'firestore_synced', get: (l) => l.firestoreSynced }
      );
    }
    if (includeProofs) {
      columns.push(
        { header: 'hmac_verified', get: (l) => l.hmacVerified },
        { header: 'hmac_mode', get: (l) => l.hmacMode },
        { header: 'hmac_signature_prefix', get: (l) => l.hmacSignaturePrefix },
        { header: 'sha256_body_hash', get: (l) => l.sha256BodyHash ?? '' },
        { header: 'sha3_384_proof_hash', get: (l) => l.sha3384ProofHash ?? '' },
        { header: 'signature_fips_204', get: (l) => l.signatureFips204 ?? '' },
        { header: 'nonce', get: (l) => l.nonce }
      );
    }
    if (includeHeaders) {
      columns.push({ header: 'redacted_headers_json', get: (l) => l.redactedHeadersJson });
    }
    if (includePayload) {
      columns.push({ header: 'request_payload_json', get: (l) => l.requestPayloadJson });
    }

    const headerLine = columns.map((c) => c.header).join(',');
    const rows = recordsToExport.map((entry) =>
      columns.map((c) => escapeCsvField(c.get(entry))).join(',')
    );
    return [headerLine, ...rows].join('\n');
  };

  const buildJsonContent = () => {
    const mapped = recordsToExport.map((l) => {
      const out: Record<string, unknown> = {};
      if (includeCore) {
        out.id = l.id;
        out.timestampUtc = l.timestampUtc;
        out.deliveryId = l.deliveryId;
        out.entryType = l.entryType;
        out.destinationKind = l.destinationKind;
        out.eventType = l.eventType;
        out.deliveryStatus = l.deliveryStatus;
      }
      if (includeMetrics) {
        out.httpStatus = l.httpStatus;
        out.latencyMs = l.latencyMs;
        out.payloadBytes = new TextEncoder().encode(l.requestPayloadJson || '').length;
        out.firestoreSynced = l.firestoreSynced;
      }
      if (includeProofs) {
        out.hmacVerified = l.hmacVerified;
        out.hmacMode = l.hmacMode;
        out.hmacSignaturePrefix = l.hmacSignaturePrefix;
        out.sha256BodyHash = l.sha256BodyHash ?? null;
        out.sha3384ProofHash = l.sha3384ProofHash ?? null;
        out.signatureFips204 = l.signatureFips204 ?? null;
        out.nonce = l.nonce;
      }
      if (includeHeaders) {
        out.redactedHeadersJson = l.redactedHeadersJson;
      }
      if (includePayload) {
        out.requestPayloadJson = l.requestPayloadJson;
      }
      return out;
    });

    const envelope = {
      exported_at_utc: new Date().toISOString(),
      export_scope: scope,
      record_count: mapped.length,
      records: mapped,
    };
    return JSON.stringify(envelope, null, prettyJson ? 2 : 0);
  };

  const handleDownload = () => {
    if (recordsToExport.length === 0) return;
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    if (format === 'CSV') {
      const content = buildCsvContent();
      downloadBlob(
        new Blob([content], { type: 'text/csv;charset=utf-8;' }),
        `OmniSentinel_Webhook_Audit_Bulk_${scope.toLowerCase()}_${stamp}.csv`
      );
      onExported(`Bulk exported ${recordsToExport.length} webhook audit records to CSV.`);
    } else {
      const content = buildJsonContent();
      downloadBlob(
        new Blob([content], { type: 'application/json' }),
        `OmniSentinel_Webhook_Audit_Bulk_${scope.toLowerCase()}_${stamp}.json`
      );
      onExported(`Bulk exported ${recordsToExport.length} webhook audit records to JSON.`);
    }
    onClose();
  };

  const estimatedKb = useMemo(() => {
    if (recordsToExport.length === 0) return '0.0';
    const sampleBytes = recordsToExport.reduce((acc, r) => {
      let bytes = includeCore ? 180 : 0;
      if (includeMetrics) bytes += 50;
      if (includeProofs) bytes += 260;
      if (includeHeaders) bytes += (r.redactedHeadersJson || '').length;
      if (includePayload) bytes += (r.requestPayloadJson || '').length;
      return acc + bytes;
    }, 0);
    return (sampleBytes / 1024).toFixed(1);
  }, [recordsToExport, includeCore, includeMetrics, includeProofs, includeHeaders, includePayload]);

  const noFieldsSelected =
    !includeCore && !includeMetrics && !includeProofs && !includeHeaders && !includePayload;

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence>
        {open && (
          <motion.div
            key="bulk-export-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Bulk Export Webhook Audit Logs"
            data-testid="webhook-bulk-export-modal"
            onClick={onClose}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
              className="w-full max-w-lg bg-slate-950 border border-cyan-700/70 rounded-xl shadow-2xl overflow-hidden font-mono text-xs"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-800 bg-slate-900">
                <div className="flex items-center gap-2">
                  <Download className="w-4 h-4 text-cyan-400" />
                  <h3 className="font-bold uppercase tracking-wider text-slate-100">
                    Bulk CSV &amp; JSON Audit Export
                  </h3>
                </div>
                <button
                  type="button"
                  aria-label="Close bulk export modal"
                  onClick={onClose}
                  className="min-w-[34px] min-h-[34px] rounded bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 space-y-4">
                <div className="space-y-1.5">
                  <span className="text-[10px] uppercase text-slate-400 block">Record Scope</span>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { key: 'SELECTED' as const, label: `Selected (${selectedLogs.length})`, disabled: selectedLogs.length === 0 },
                      { key: 'FILTERED' as const, label: `Filtered (${filteredLogs.length})`, disabled: filteredLogs.length === 0 },
                      { key: 'ALL' as const, label: `All (${allLogs.length})`, disabled: allLogs.length === 0 },
                    ].map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        disabled={opt.disabled}
                        onClick={() => setScope(opt.key)}
                        className={`min-h-[36px] px-2 rounded-lg border text-[11px] font-bold disabled:opacity-35 ${
                          scope === opt.key
                            ? 'bg-cyan-950/70 border-cyan-500 text-cyan-200'
                            : 'bg-slate-900 border-slate-700 text-slate-300'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="text-[10px] uppercase text-slate-400 block">Export Format</span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      data-testid="bulk-export-format-csv"
                      onClick={() => setFormat('CSV')}
                      className={`min-h-[40px] px-3 rounded-lg border flex items-center justify-center gap-2 font-bold ${
                        format === 'CSV'
                          ? 'bg-emerald-950/60 border-emerald-500 text-emerald-200'
                          : 'bg-slate-900 border-slate-700 text-slate-300'
                      }`}
                    >
                      <FileSpreadsheet className="w-4 h-4" /> CSV (Formula-Safe)
                    </button>
                    <button
                      type="button"
                      data-testid="bulk-export-format-json"
                      onClick={() => setFormat('JSON')}
                      className={`min-h-[40px] px-3 rounded-lg border flex items-center justify-center gap-2 font-bold ${
                        format === 'JSON'
                          ? 'bg-cyan-950/60 border-cyan-500 text-cyan-200'
                          : 'bg-slate-900 border-slate-700 text-slate-300'
                      }`}
                    >
                      <FileJson className="w-4 h-4" /> JSON Archive
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="text-[10px] uppercase text-slate-400 block">Included Field Groups</span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-slate-300">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={includeCore} onChange={(e) => setIncludeCore(e.target.checked)} className="accent-cyan-500" />
                      Core Metadata &amp; Status
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={includeMetrics} onChange={(e) => setIncludeMetrics(e.target.checked)} className="accent-cyan-500" />
                      HTTP, Latency &amp; Payload Size
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={includeProofs} onChange={(e) => setIncludeProofs(e.target.checked)} className="accent-cyan-500" />
                      HMAC &amp; PQC Proof Digests
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={includePayload} onChange={(e) => setIncludePayload(e.target.checked)} className="accent-cyan-500" />
                      Request Payload JSON
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={includeHeaders} onChange={(e) => setIncludeHeaders(e.target.checked)} className="accent-cyan-500" />
                      Redacted Headers JSON
                    </label>
                    {format === 'JSON' && (
                      <label className="flex items-center gap-2 cursor-pointer text-cyan-300">
                        <input type="checkbox" checked={prettyJson} onChange={(e) => setPrettyJson(e.target.checked)} className="accent-cyan-500" />
                        Pretty-print JSON
                      </label>
                    )}
                  </div>
                </div>

                <div className="rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-2 flex items-center justify-between text-[11px] text-slate-400">
                  <span>
                    Ready: <strong className="text-slate-100">{recordsToExport.length}</strong> record{recordsToExport.length === 1 ? '' : 's'}
                  </span>
                  <span>Est. size: ~{estimatedKb} KB</span>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={onClose}
                    className="min-h-[38px] px-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    data-testid="bulk-export-download-btn"
                    onClick={handleDownload}
                    disabled={recordsToExport.length === 0 || noFieldsSelected}
                    className="min-h-[38px] px-4 rounded-lg bg-emerald-950/80 hover:bg-emerald-900 border border-emerald-500/80 text-emerald-100 font-bold flex items-center gap-1.5 disabled:opacity-40"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download {format}
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
};
