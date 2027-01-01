import React, { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  CheckCircle2,
  Cloud,
  CloudOff,
  Download,
  FileCode2,
  FileJson,
  FileSpreadsheet,
  Filter,
  KeyRound,
  LogIn,
  LogOut,
  RotateCcw,
  Search,
  Trash2,
  Webhook,
  XCircle,
} from 'lucide-react';
import {
  deleteFirestoreWebhookAuditLog,
  extractOriginIpFromAuditData,
  extractPayloadTagsFromJson,
  loadLocalWebhookAuditLogs,
  saveLocalWebhookAuditLogs,
  subscribeWebhookAuditLogs,
  toInspectableDeliveryRecord,
  WEBHOOK_AUDIT_UPDATED_EVENT,
  type WebhookAuditLogEntry,
} from '../../services/firestoreWebhookAuditService';
import {
  signInWithGoogleForFirestore,
  signOutFirestore,
  subscribeAuthUser,
} from '../../services/firestoreRemediationService';
import { useGovernance } from '../../context/GovernanceContext';
import { hasRolePermission } from '../../services/rbacTokenService';
import type { WebhookTestDeliveryResponse } from '../../services/vardataApiService';
import { StatusBadge } from '../ui/StatusBadge';
import { useToast } from '../ui/Toast';
import { downloadBlob, escapeCsvField } from './gsri-monitor/exportUtils';
import { WebhookAuditBulkExportModal } from './WebhookAuditBulkExportModal';

interface WebhookAuditHistoryPanelProps {
  onInspectRecord: (record: WebhookTestDeliveryResponse) => void;
}

type QuickFilterKey = 'ALL' | 'FAILED' | 'HMAC_VALID' | 'REPLAY_RISK' | 'SLACK' | 'PAGERDUTY';
type StatusCodeFacet = 'ALL' | '2XX' | '4XX' | '5XX' | 'SPOOL';
type ChannelFacet = 'ALL' | 'SLACK' | 'PAGERDUTY' | 'GENERIC' | 'LOCAL_HMAC';
type PayloadSizeFacet = 'ALL' | 'SMALL' | 'MEDIUM' | 'LARGE';

const QUICK_FILTERS: { key: QuickFilterKey; label: string }[] = [
  { key: 'ALL', label: 'All' },
  { key: 'FAILED', label: 'Failed / Blocked' },
  { key: 'HMAC_VALID', label: 'HMAC Valid' },
  { key: 'REPLAY_RISK', label: 'Replay Risk' },
  { key: 'SLACK', label: 'Slack' },
  { key: 'PAGERDUTY', label: 'PagerDuty' },
];

const UTF8_ENCODER = new TextEncoder();

function payloadByteLength(entry: WebhookAuditLogEntry): number {
  return UTF8_ENCODER.encode(entry.requestPayloadJson || '').length;
}

function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function isFailureStatus(entry: WebhookAuditLogEntry): boolean {
  const s = entry.deliveryStatus.toUpperCase();
  return (
    s.startsWith('BLOCKED') ||
    s.startsWith('FAILED') ||
    s === 'INVALID' ||
    entry.httpStatus >= 400
  );
}

function matchesStatusCodeFacet(entry: WebhookAuditLogEntry, facet: StatusCodeFacet): boolean {
  if (facet === 'ALL') return true;
  const code = entry.httpStatus || 0;
  if (facet === '2XX') return code >= 200 && code < 300;
  if (facet === '4XX') return code >= 400 && code < 500;
  if (facet === '5XX') return code >= 500;
  return code === 0;
}

function matchesPayloadSizeFacet(bytes: number, facet: PayloadSizeFacet): boolean {
  if (facet === 'ALL') return true;
  if (facet === 'SMALL') return bytes < 500;
  if (facet === 'MEDIUM') return bytes >= 500 && bytes <= 2048;
  return bytes > 2048;
}

export const WebhookAuditHistoryPanel: React.FC<WebhookAuditHistoryPanelProps> = ({
  onInspectRecord,
}) => {
  const { showToast } = useToast();
  const { userRole } = useGovernance();
  const canExport = hasRolePermission(userRole, 'export:download');
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [logs, setLogs] = useState<WebhookAuditLogEntry[]>(() => loadLocalWebhookAuditLogs());
  const [firestoreError, setFirestoreError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [includePayloadSearch, setIncludePayloadSearch] = useState(true);
  const [quickFilter, setQuickFilter] = useState<QuickFilterKey>('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | WebhookAuditLogEntry['entryType']>('ALL');
  const [statusCodeFacet, setStatusCodeFacet] = useState<StatusCodeFacet>('ALL');
  const [channelFacet, setChannelFacet] = useState<ChannelFacet>('ALL');
  const [payloadSizeFacet, setPayloadSizeFacet] = useState<PayloadSizeFacet>('ALL');
  const [originIpFilter, setOriginIpFilter] = useState('');
  const [payloadTagInput, setPayloadTagInput] = useState('');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [tagMatchMode, setTagMatchMode] = useState<'ANY' | 'ALL'>('ANY');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);
  const [bulkExportOpen, setBulkExportOpen] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);

  useEffect(() => {
    const unsubAuth = subscribeAuthUser((user) => setAuthUser(user));
    return unsubAuth;
  }, []);

  useEffect(() => {
    if (!authUser) {
      setLogs(loadLocalWebhookAuditLogs());
      const syncLocal = () => setLogs(loadLocalWebhookAuditLogs());
      window.addEventListener(WEBHOOK_AUDIT_UPDATED_EVENT, syncLocal);
      return () => window.removeEventListener(WEBHOOK_AUDIT_UPDATED_EVENT, syncLocal);
    }

    setFirestoreError(null);
    const unsub = subscribeWebhookAuditLogs(
      authUser.uid,
      (remoteLogs) => {
        setLogs(remoteLogs);
        saveLocalWebhookAuditLogs(remoteLogs);
      },
      (err) => {
        setFirestoreError(err.message);
        setLogs(loadLocalWebhookAuditLogs());
      }
    );
    return unsub;
  }, [authUser]);

  const duplicateNonceSet = useMemo(() => {
    const counts = new Map<string, number>();
    for (const entry of logs) {
      if (!entry.nonce) continue;
      counts.set(entry.nonce, (counts.get(entry.nonce) ?? 0) + 1);
    }
    const dups = new Set<string>();
    counts.forEach((count, nonce) => {
      if (count > 1) dups.add(nonce);
    });
    return dups;
  }, [logs]);

  const enrichedLogs = useMemo(
    () =>
      logs.map((entry) => ({
        entry,
        bytes: payloadByteLength(entry),
        originIp:
          entry.originIp ??
          extractOriginIpFromAuditData(entry.requestPayloadJson, entry.redactedHeadersJson) ??
          'local-spool',
        tags:
          entry.payloadTags && entry.payloadTags.length > 0
            ? entry.payloadTags
            : extractPayloadTagsFromJson(entry.requestPayloadJson),
      })),
    [logs]
  );

  const availableTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of enrichedLogs) {
      for (const tag of item.tags) {
        counts.set(tag, (counts.get(tag) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12)
      .map(([tag]) => tag);
  }, [enrichedLogs]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const ipQuery = originIpFilter.trim().toLowerCase();
    const freeTagTerms = payloadTagInput
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);
    const activeTags = Array.from(new Set([...selectedTags, ...freeTagTerms]));

    return enrichedLogs.filter(({ entry, bytes, originIp, tags }) => {
      if (typeFilter !== 'ALL' && entry.entryType !== typeFilter) return false;
      if (quickFilter === 'FAILED' && !isFailureStatus(entry)) return false;
      if (quickFilter === 'HMAC_VALID' && !entry.hmacVerified) return false;
      if (
        quickFilter === 'REPLAY_RISK' &&
        entry.entryType !== 'REPLAY_TEST' &&
        !duplicateNonceSet.has(entry.nonce)
      ) {
        return false;
      }
      if (quickFilter === 'SLACK' && entry.destinationKind !== 'SLACK') return false;
      if (quickFilter === 'PAGERDUTY' && entry.destinationKind !== 'PAGERDUTY') return false;
      if (!matchesStatusCodeFacet(entry, statusCodeFacet)) return false;
      if (channelFacet !== 'ALL' && entry.destinationKind !== channelFacet) return false;
      if (!matchesPayloadSizeFacet(bytes, payloadSizeFacet)) return false;
      if (ipQuery && !originIp.toLowerCase().includes(ipQuery)) return false;
      if (activeTags.length > 0) {
        const matchesTag =
          tagMatchMode === 'ALL'
            ? activeTags.every((wanted) => tags.some((t) => t.includes(wanted)))
            : activeTags.some((wanted) => tags.some((t) => t.includes(wanted)));
        if (!matchesTag) return false;
      }
      if (!q) return true;

      const metaMatch =
        entry.deliveryId.toLowerCase().includes(q) ||
        entry.destinationKind.toLowerCase().includes(q) ||
        entry.eventType.toLowerCase().includes(q) ||
        entry.deliveryStatus.toLowerCase().includes(q) ||
        entry.hmacMode.toLowerCase().includes(q) ||
        entry.nonce.toLowerCase().includes(q) ||
        originIp.toLowerCase().includes(q) ||
        tags.some((t) => t.includes(q));
      if (metaMatch) return true;
      if (includePayloadSearch) {
        return entry.requestPayloadJson.toLowerCase().includes(q);
      }
      return false;
    });
  }, [
    enrichedLogs,
    searchQuery,
    includePayloadSearch,
    quickFilter,
    typeFilter,
    statusCodeFacet,
    channelFacet,
    payloadSizeFacet,
    originIpFilter,
    payloadTagInput,
    selectedTags,
    tagMatchMode,
    duplicateNonceSet,
  ]);

  const filteredLogs = useMemo(() => filteredItems.map((i) => i.entry), [filteredItems]);
  const selectedLogs = useMemo(
    () => logs.filter((entry) => selectedIds.has(entry.id)),
    [logs, selectedIds]
  );

  const allFilteredSelected =
    filteredLogs.length > 0 && filteredLogs.every((e) => selectedIds.has(e.id));

  const activeFacetCount = useMemo(() => {
    let n = 0;
    if (searchQuery.trim()) n += 1;
    if (quickFilter !== 'ALL') n += 1;
    if (typeFilter !== 'ALL') n += 1;
    if (statusCodeFacet !== 'ALL') n += 1;
    if (channelFacet !== 'ALL') n += 1;
    if (payloadSizeFacet !== 'ALL') n += 1;
    if (originIpFilter.trim()) n += 1;
    if (payloadTagInput.trim() || selectedTags.length > 0) n += 1;
    return n;
  }, [
    searchQuery,
    quickFilter,
    typeFilter,
    statusCodeFacet,
    channelFacet,
    payloadSizeFacet,
    originIpFilter,
    payloadTagInput,
    selectedTags,
  ]);

  const handleResetFilters = () => {
    setSearchQuery('');
    setQuickFilter('ALL');
    setTypeFilter('ALL');
    setStatusCodeFacet('ALL');
    setChannelFacet('ALL');
    setPayloadSizeFacet('ALL');
    setOriginIpFilter('');
    setPayloadTagInput('');
    setSelectedTags([]);
  };

  const toggleTagChip = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const toggleSelectAllFiltered = () => {
    if (allFilteredSelected) {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        for (const e of filteredLogs) next.delete(e.id);
        return next;
      });
    } else {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        for (const e of filteredLogs) next.add(e.id);
        return next;
      });
    }
  };

  const toggleSelectRow = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSignIn = async () => {
    setAuthBusy(true);
    try {
      await signInWithGoogleForFirestore();
      showToast('Connected to Firestore for persistent webhook audit storage.', {
        title: 'Firestore Sync Enabled',
        variant: 'SUCCESS',
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Google Sign-In unavailable', {
        title: 'Sign-In Failed',
        variant: 'WARNING',
      });
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOutFirestore();
    showToast('Signed out of Firestore sync; local audit cache remains active.', {
      title: 'Signed Out',
      variant: 'INFO',
    });
  };

  const handleDelete = async (entry: WebhookAuditLogEntry) => {
    const next = logs.filter((item) => item.id !== entry.id);
    setLogs(next);
    setSelectedIds((prev) => {
      const updated = new Set(prev);
      updated.delete(entry.id);
      return updated;
    });
    saveLocalWebhookAuditLogs(next);
    if (authUser) {
      try {
        await deleteFirestoreWebhookAuditLog(authUser.uid, entry.id);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Delete failed on server', {
          title: 'Sync Notice',
          variant: 'WARNING',
        });
      }
    }
  };

  const handleExportCsv = () => {
    if (!canExport) {
      showToast(`Role ${userRole} lacks 'export:download' permission.`, {
        title: 'Export Restricted',
        variant: 'WARNING',
      });
      return;
    }
    const headers = [
      'id',
      'timestamp_utc',
      'entry_type',
      'destination_kind',
      'event_type',
      'origin_ip',
      'payload_tags',
      'delivery_status',
      'http_status',
      'payload_bytes',
      'hmac_verified',
      'hmac_mode',
      'hmac_signature_prefix',
      'nonce',
      'latency_ms',
      'firestore_synced',
      'request_payload_json',
    ];
    const rows = filteredItems.map(({ entry: l, bytes, originIp, tags }) =>
      [
        l.id,
        l.timestampUtc,
        l.entryType,
        l.destinationKind,
        l.eventType,
        originIp,
        tags.join('|'),
        l.deliveryStatus,
        l.httpStatus,
        bytes,
        l.hmacVerified,
        l.hmacMode,
        l.hmacSignaturePrefix,
        l.nonce,
        l.latencyMs,
        l.firestoreSynced,
        l.requestPayloadJson,
      ]
        .map(escapeCsvField)
        .join(',')
    );
    downloadBlob(
      new Blob([[headers.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' }),
      `OmniSentinel_Webhook_HMAC_Audit_Logs_${new Date().toISOString().slice(0, 10)}.csv`
    );
    showToast(`Exported ${filteredLogs.length} webhook audit records to CSV.`, {
      title: 'Audit CSV Exported',
      variant: 'SUCCESS',
    });
  };

  const handleExportJson = () => {
    if (!canExport) {
      showToast(`Role ${userRole} lacks 'export:download' permission.`, {
        title: 'Export Restricted',
        variant: 'WARNING',
      });
      return;
    }
    downloadBlob(
      new Blob(
        [
          JSON.stringify(
            {
              exported_at_utc: new Date().toISOString(),
              storage_mode: authUser ? 'FIRESTORE_SYNCED' : 'LOCAL_CACHE',
              filter_query: searchQuery || null,
              active_facets: {
                quickFilter,
                typeFilter,
                statusCodeFacet,
                channelFacet,
                payloadSizeFacet,
                originIpFilter: originIpFilter || null,
                payloadTags: selectedTags,
                tagMatchMode,
              },
              record_count: filteredLogs.length,
              records: filteredItems.map(({ entry, originIp, tags }) => ({
                ...entry,
                originIp,
                payloadTags: tags,
              })),
            },
            null,
            2
          ),
        ],
        { type: 'application/json' }
      ),
      `OmniSentinel_Webhook_HMAC_Audit_Logs_${new Date().toISOString().slice(0, 10)}.json`
    );
    showToast(`Exported ${filteredLogs.length} webhook audit records to JSON.`, {
      title: 'Audit JSON Exported',
      variant: 'SUCCESS',
    });
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();

  return (
    <MotionConfig reducedMotion="user">
      <section
        data-testid="webhook-audit-history-panel"
        className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4 font-mono"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <Webhook className="w-4 h-4 text-cyan-400" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                Real-Time Webhook Delivery &amp; HMAC Verification Audit History ({logs.length})
              </h2>
              <motion.span
                key={authUser && !firestoreError ? 'fs' : 'local'}
                initial={{ scale: 0.92, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold border ${
                  authUser && !firestoreError
                    ? 'bg-emerald-950/70 border-emerald-600/80 text-emerald-300'
                    : 'bg-amber-950/60 border-amber-700/80 text-amber-300'
                }`}
              >
                {authUser && !firestoreError ? (
                  <>
                    <Cloud className="w-3 h-3" /> FIRESTORE PERSISTENT
                  </>
                ) : (
                  <>
                    <CloudOff className="w-3 h-3" /> LOCAL AUDIT CACHE
                  </>
                )}
              </motion.span>
            </div>
            <p className="text-[11px] text-slate-400">
              Multi-facet search by HTTP status code, channel, payload size, and JSON body. Select rows for customizable bulk CSV/JSON audit exports.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            {authUser ? (
              <button
                type="button"
                data-testid="webhook-audit-signout-btn"
                onClick={() => void handleSignOut()}
                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 flex items-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" /> Sign Out ({authUser.email?.split('@')[0] ?? 'User'})
              </button>
            ) : (
              <button
                type="button"
                data-testid="webhook-audit-signin-btn"
                onClick={() => void handleSignIn()}
                disabled={authBusy}
                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-indigo-950/70 hover:bg-indigo-900 border border-indigo-600/80 text-indigo-200 font-bold flex items-center gap-1.5 disabled:opacity-50"
              >
                <LogIn className="w-3.5 h-3.5" /> {authBusy ? 'Connecting…' : 'Sync to Firestore'}
              </button>
            )}
            <button
              type="button"
              data-testid="webhook-audit-bulk-export-btn"
              onClick={() => {
                if (!canExport) {
                  showToast(`Role ${userRole} lacks 'export:download' permission.`, {
                    title: 'Export Restricted',
                    variant: 'WARNING',
                  });
                  return;
                }
                setBulkExportOpen(true);
              }}
              disabled={logs.length === 0 || !canExport}
              className="min-h-[38px] px-3 py-1.5 rounded-lg bg-indigo-950/60 hover:bg-indigo-900/80 border border-indigo-600/80 text-indigo-200 font-bold flex items-center gap-1.5 disabled:opacity-40"
            >
              <Download className="w-3.5 h-3.5" /> Bulk Export
              {selectedIds.size > 0 ? ` (${selectedIds.size})` : ''}
            </button>
            <button
              type="button"
              data-testid="webhook-audit-export-csv-btn"
              onClick={handleExportCsv}
              disabled={filteredLogs.length === 0 || !canExport}
              className="min-h-[38px] px-3 py-1.5 rounded-lg bg-emerald-950/40 hover:bg-emerald-900/60 border border-emerald-700/70 text-emerald-300 font-bold flex items-center gap-1.5 disabled:opacity-40"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" /> CSV
            </button>
            <button
              type="button"
              data-testid="webhook-audit-export-json-btn"
              onClick={handleExportJson}
              disabled={filteredLogs.length === 0 || !canExport}
              className="min-h-[38px] px-3 py-1.5 rounded-lg bg-cyan-950/40 hover:bg-cyan-900/60 border border-cyan-700/70 text-cyan-300 font-bold flex items-center gap-1.5 disabled:opacity-40"
            >
              <FileJson className="w-3.5 h-3.5" /> JSON
            </button>
          </div>
        </div>

        {firestoreError && (
          <div className="rounded-lg border border-amber-700/70 bg-amber-950/30 px-3 py-2 text-[11px] text-amber-200">
            Firestore notice: {firestoreError} (Falling back to local browser audit cache.)
          </div>
        )}

        {/* Quick Filter Chips */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Quick audit filters">
            {QUICK_FILTERS.map((chip) => {
              const active = quickFilter === chip.key;
              return (
                <button
                  key={chip.key}
                  type="button"
                  data-testid={`audit-quick-filter-${chip.key.toLowerCase()}`}
                  onClick={() => setQuickFilter(chip.key)}
                  className={`relative min-h-[34px] px-3 py-1 rounded-full text-[10px] font-bold border transition-colors ${
                    active
                      ? 'text-cyan-100 border-cyan-500/80'
                      : 'text-slate-400 border-slate-700/80 bg-slate-950/70 hover:text-slate-200'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="webhook-audit-filter-pill"
                      transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-cyan-900/70 -z-0"
                    />
                  )}
                  <span className="relative z-10">{chip.label}</span>
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-2 text-[10px] text-slate-400">
            {activeFacetCount > 0 && (
              <button
                type="button"
                data-testid="audit-reset-filters-btn"
                onClick={handleResetFilters}
                className="min-h-[30px] px-2.5 py-1 rounded bg-slate-950 hover:bg-slate-800 border border-slate-700 text-amber-300 font-bold flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" /> Reset ({activeFacetCount})
              </button>
            )}
            <span>
              Showing <strong className="text-slate-200">{filteredLogs.length}</strong> of {logs.length}
            </span>
          </div>
        </div>

        {/* Search & Payload Filter Toolbar */}
        <div className="flex flex-col md:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              aria-label="Filter webhook audit logs"
              data-testid="webhook-audit-search-input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                includePayloadSearch
                  ? 'Search delivery ID, destination, status, or JSON payload text...'
                  : 'Filter by delivery ID, destination, event, or status...'
              }
              className="w-full min-h-[38px] pl-8 pr-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-200 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
            />
          </div>
          <button
            type="button"
            data-testid="webhook-audit-payload-search-toggle"
            onClick={() => setIncludePayloadSearch((v) => !v)}
            className={`min-h-[38px] px-3 py-1.5 rounded-lg border text-[11px] font-bold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              includePayloadSearch
                ? 'bg-violet-950/60 border-violet-500/80 text-violet-200'
                : 'bg-slate-950 border-slate-700 text-slate-400 hover:text-slate-200'
            }`}
          >
            <FileCode2 className="w-3.5 h-3.5" />
            Payload JSON: {includePayloadSearch ? 'ON' : 'OFF'}
          </button>
          <select
            aria-label="Filter by audit entry type"
            data-testid="webhook-audit-type-select"
            value={typeFilter}
            onChange={(e) =>
              setTypeFilter(e.target.value as 'ALL' | WebhookAuditLogEntry['entryType'])
            }
            className="min-h-[38px] px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-200"
          >
            <option value="ALL">All Types ({logs.length})</option>
            <option value="DELIVERY">Single Deliveries</option>
            <option value="BATCH_DELIVERY">Batch Slack / PagerDuty</option>
            <option value="HMAC_VERIFICATION">HMAC Verifications</option>
            <option value="REPLAY_TEST">Replay Tests</option>
          </select>
        </div>

        {/* Multi-Facet Filter Row (Status Code, Delivery Channel, Payload Size) */}
        <div
          data-testid="audit-multi-facet-bar"
          className="grid grid-cols-1 sm:grid-cols-3 gap-2 bg-slate-950/60 border border-slate-800 rounded-lg p-2.5 text-[11px]"
        >
          <label className="flex items-center gap-2 text-slate-400">
            <Filter className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span className="whitespace-nowrap">Status:</span>
            <select
              aria-label="Filter by HTTP status code"
              data-testid="audit-facet-status-code"
              value={statusCodeFacet}
              onChange={(e) => setStatusCodeFacet(e.target.value as StatusCodeFacet)}
              className="flex-1 min-h-[34px] bg-slate-900 border border-slate-700 rounded px-2 text-slate-200"
            >
              <option value="ALL">All HTTP Codes</option>
              <option value="2XX">2xx Success</option>
              <option value="4XX">4xx Client / Auth</option>
              <option value="5XX">5xx Server Error</option>
              <option value="SPOOL">0 / Local Spool</option>
            </select>
          </label>
          <label className="flex items-center gap-2 text-slate-400">
            <span className="whitespace-nowrap">Channel:</span>
            <select
              aria-label="Filter by delivery channel"
              data-testid="audit-facet-channel"
              value={channelFacet}
              onChange={(e) => setChannelFacet(e.target.value as ChannelFacet)}
              className="flex-1 min-h-[34px] bg-slate-900 border border-slate-700 rounded px-2 text-slate-200"
            >
              <option value="ALL">All Channels</option>
              <option value="SLACK">Slack</option>
              <option value="PAGERDUTY">PagerDuty</option>
              <option value="GENERIC">Generic HTTPS</option>
              <option value="LOCAL_HMAC">Local HMAC</option>
            </select>
          </label>
          <label className="flex items-center gap-2 text-slate-400">
            <span className="whitespace-nowrap">Payload Size:</span>
            <select
              aria-label="Filter by payload size"
              data-testid="audit-facet-payload-size"
              value={payloadSizeFacet}
              onChange={(e) => setPayloadSizeFacet(e.target.value as PayloadSizeFacet)}
              className="flex-1 min-h-[34px] bg-slate-900 border border-slate-700 rounded px-2 text-slate-200"
            >
              <option value="ALL">Any Size</option>
              <option value="SMALL">Small (&lt; 500 B)</option>
              <option value="MEDIUM">Medium (500 B – 2 KB)</option>
              <option value="LARGE">Large (&gt; 2 KB)</option>
            </select>
          </label>
        </div>

        {/* Advanced Multi-Criteria Filter Row: Payload Tags & Origin IP */}
        <div
          data-testid="audit-tags-ip-filter-bar"
          className="bg-slate-950/60 border border-slate-800 rounded-lg p-2.5 space-y-2 text-[11px]"
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-2">
            <label className="md:col-span-4 flex items-center gap-2 text-slate-400">
              <span className="whitespace-nowrap">Origin IP:</span>
              <input
                type="text"
                aria-label="Filter by origin IP or subnet prefix"
                data-testid="audit-facet-origin-ip"
                value={originIpFilter}
                onChange={(e) => setOriginIpFilter(e.target.value)}
                placeholder="e.g. 10.24., 127.0.0.1, local-spool"
                className="flex-1 min-h-[34px] bg-slate-900 border border-slate-700 rounded px-2 text-slate-200 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
              />
            </label>
            <label className="md:col-span-6 flex items-center gap-2 text-slate-400">
              <span className="whitespace-nowrap">Payload Tags:</span>
              <input
                type="text"
                aria-label="Filter by comma-separated payload tags"
                data-testid="audit-facet-payload-tag"
                value={payloadTagInput}
                onChange={(e) => setPayloadTagInput(e.target.value)}
                placeholder="Comma-separated tags (e.g. gsri-breach, admin-test)"
                className="flex-1 min-h-[34px] bg-slate-900 border border-slate-700 rounded px-2 text-slate-200 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
              />
            </label>
            <div className="md:col-span-2 flex items-center justify-end gap-1">
              <button
                type="button"
                data-testid="audit-tag-match-mode"
                onClick={() => setTagMatchMode((m) => (m === 'ANY' ? 'ALL' : 'ANY'))}
                className="w-full min-h-[34px] px-2 rounded bg-slate-900 hover:bg-slate-800 border border-violet-700/70 text-violet-200 text-[10px] font-bold"
              >
                Tags: {tagMatchMode === 'ANY' ? 'OR (Any)' : 'AND (All)'}
              </button>
            </div>
          </div>

          {availableTags.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[10px] text-slate-500">Extracted tags:</span>
              {availableTags.map((tag) => {
                const active = selectedTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    data-testid={`audit-tag-chip-${tag}`}
                    onClick={() => toggleTagChip(tag)}
                    className={`min-h-[26px] px-2 py-0.5 rounded-full text-[10px] border transition-colors ${
                      active
                        ? 'bg-violet-900/80 border-violet-400 text-violet-100 font-bold'
                        : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-violet-500/70'
                    }`}
                  >
                    #{tag}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Sticky Bulk Selection Bar */}
        <AnimatePresence>
          {selectedIds.size > 0 && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="rounded-lg border border-indigo-600/70 bg-indigo-950/40 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]"
            >
              <span className="text-indigo-200 font-bold">
                {selectedIds.size} audit record{selectedIds.size === 1 ? '' : 's'} selected
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setBulkExportOpen(true)}
                  className="min-h-[32px] px-3 rounded bg-indigo-900 hover:bg-indigo-800 border border-indigo-500 text-indigo-100 font-bold flex items-center gap-1"
                >
                  <Download className="w-3 h-3" /> Export Selected
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedIds(new Set())}
                  className="min-h-[32px] px-2.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300"
                >
                  Clear
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {filteredItems.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-lg border border-slate-800 bg-slate-950/60 p-6 text-center text-xs text-slate-400"
          >
            {logs.length === 0 ? (
              <>
                No webhook delivery or HMAC verification logs recorded yet. Run a test in the{' '}
                <strong className="text-cyan-300">Administrative Webhook Testing Panel</strong> or trigger a scheduled health check above to populate this audit trail.
              </>
            ) : (
              <>
                No audit entries match the current search and multi-facet criteria. Try resetting your filters.
              </>
            )}
          </motion.div>
        ) : (
          <div className="overflow-x-auto border border-slate-800 rounded-lg">
            <table className="w-full text-left text-[11px] border-collapse">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-950 text-slate-400">
                  <th className="p-2.5 w-9">
                    <input
                      type="checkbox"
                      aria-label="Select all filtered audit rows"
                      checked={allFilteredSelected}
                      onChange={toggleSelectAllFiltered}
                      className="w-3.5 h-3.5 accent-cyan-500 cursor-pointer"
                    />
                  </th>
                  <th className="p-2.5">Timestamp (UTC)</th>
                  <th className="p-2.5">Delivery / Event</th>
                  <th className="p-2.5">Channel / Size</th>
                  <th className="p-2.5">Status / HTTP</th>
                  <th className="p-2.5">HMAC Proof</th>
                  <th className="p-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                <AnimatePresence initial={false}>
                  {filteredItems.map(({ entry, bytes, originIp, tags }, idx) => {
                    const payloadHit =
                      includePayloadSearch &&
                      normalizedQuery.length > 0 &&
                      entry.requestPayloadJson.toLowerCase().includes(normalizedQuery);
                    const badgeStatus =
                      entry.deliveryStatus.startsWith('DELIVERED') ||
                      entry.deliveryStatus === 'VALID'
                        ? 'COMPLIANT'
                        : entry.deliveryStatus.startsWith('BLOCKED') ||
                          entry.deliveryStatus.startsWith('FAILED') ||
                          entry.deliveryStatus === 'INVALID'
                        ? 'CRITICAL'
                        : 'INFO';
                    const isSelected = selectedIds.has(entry.id);
                    const isExpanded = expandedRowId === entry.id;
                    let prettyPayload = entry.requestPayloadJson;
                    if (isExpanded) {
                      try {
                        prettyPayload = JSON.stringify(JSON.parse(entry.requestPayloadJson), null, 2);
                      } catch {
                        prettyPayload = entry.requestPayloadJson;
                      }
                    }

                    return (
                      <React.Fragment key={entry.id}>
                        <motion.tr
                          layout
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, x: -16 }}
                          transition={{
                            type: 'spring',
                            stiffness: 380,
                            damping: 30,
                            delay: Math.min(idx * 0.02, 0.16),
                          }}
                          className={`hover:bg-slate-950/70 transition-colors ${
                            isSelected ? 'bg-indigo-950/20' : ''
                          }`}
                        >
                          <td className="p-2.5">
                            <input
                              type="checkbox"
                              aria-label={`Select audit row ${entry.deliveryId}`}
                              checked={isSelected}
                              onChange={() => toggleSelectRow(entry.id)}
                              className="w-3.5 h-3.5 accent-cyan-500 cursor-pointer"
                            />
                          </td>
                          <td className="p-2.5 text-slate-400 whitespace-nowrap">
                            {entry.timestampUtc.replace('T', ' ').slice(0, 19)}
                          </td>
                          <td className="p-2.5">
                            <div className="font-bold text-slate-100">{entry.deliveryId}</div>
                            <div className="text-[10px] text-slate-400 flex items-center gap-1.5 flex-wrap">
                              <span>
                                {entry.entryType} • {entry.eventType}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700 text-slate-300 text-[9px]">
                                IP: {originIp}
                              </span>
                              {tags.slice(0, 3).map((tag) => (
                                <span
                                  key={tag}
                                  className="px-1.5 py-0.5 rounded bg-violet-950/60 border border-violet-700/70 text-violet-200 text-[9px]"
                                >
                                  #{tag}
                                </span>
                              ))}
                              {payloadHit && (
                                <span className="px-1.5 py-0.5 rounded bg-violet-950/80 border border-violet-600/70 text-violet-200 text-[9px] font-bold">
                                  PAYLOAD MATCH
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="p-2.5">
                            <div className="flex flex-col items-start gap-1">
                              <span className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700 text-cyan-300 text-[10px]">
                                {entry.destinationKind}
                              </span>
                              <span className="text-[10px] text-slate-500">
                                {formatByteSize(bytes)}
                              </span>
                            </div>
                          </td>
                          <td className="p-2.5">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <AnimatePresence mode="wait">
                                <motion.span
                                  key={`${entry.id}-${entry.deliveryStatus}`}
                                  initial={{ scale: 0.9, opacity: 0 }}
                                  animate={{ scale: 1, opacity: 1 }}
                                  exit={{ scale: 0.9, opacity: 0 }}
                                  transition={{ duration: 0.18 }}
                                  className="inline-flex"
                                >
                                  <StatusBadge
                                    status={badgeStatus}
                                    text={entry.deliveryStatus}
                                    size="sm"
                                  />
                                </motion.span>
                              </AnimatePresence>
                              <span className="text-[10px] text-slate-400">
                                HTTP {entry.httpStatus || 'SPOOL'} • {entry.latencyMs}ms
                              </span>
                            </div>
                          </td>
                          <td className="p-2.5">
                            <div className="flex items-center gap-1 text-[10px]">
                              {entry.hmacVerified ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                              ) : (
                                <XCircle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                              )}
                              <span className="text-slate-300">{entry.hmacMode}</span>
                            </div>
                          </td>
                          <td className="p-2.5 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                data-testid={`audit-preview-payload-${entry.id}`}
                                onClick={() => setExpandedRowId(isExpanded ? null : entry.id)}
                                className={`min-h-[34px] px-2 py-1 rounded border text-[10px] font-bold flex items-center gap-1 ${
                                  isExpanded
                                    ? 'bg-violet-950/80 border-violet-500 text-violet-200'
                                    : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-300'
                                }`}
                              >
                                <FileCode2 className="w-3 h-3" /> {isExpanded ? 'Hide' : 'JSON'}
                              </button>
                              <button
                                type="button"
                                data-testid={`audit-inspect-hmac-${entry.id}`}
                                onClick={() => onInspectRecord(toInspectableDeliveryRecord(entry))}
                                className="min-h-[34px] px-2.5 py-1 rounded bg-cyan-950/60 hover:bg-cyan-900 border border-cyan-700/70 text-cyan-300 text-[10px] font-bold flex items-center gap-1"
                              >
                                <KeyRound className="w-3 h-3" /> Inspect
                              </button>
                              <button
                                type="button"
                                aria-label={`Delete audit record ${entry.deliveryId}`}
                                onClick={() => void handleDelete(entry)}
                                className="min-w-[34px] min-h-[34px] rounded bg-slate-800 hover:bg-rose-950 border border-slate-700 hover:border-rose-700 text-slate-400 hover:text-rose-300 flex items-center justify-center"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </motion.tr>
                        {isExpanded && (
                          <tr className="bg-slate-950/90">
                            <td colSpan={7} className="p-3 border-t border-slate-800/70">
                              <div className="space-y-1.5">
                                <div className="flex items-center justify-between text-[10px] text-slate-400">
                                  <span className="font-bold text-violet-300">
                                    Payload Preview ({formatByteSize(bytes)}) • Nonce: {entry.nonce}
                                  </span>
                                  <span>Signature: {entry.hmacSignaturePrefix}</span>
                                </div>
                                <pre className="bg-slate-900 border border-slate-800 rounded-lg p-2.5 text-[10px] text-emerald-300 overflow-x-auto max-h-48">
                                  {prettyPayload}
                                </pre>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </AnimatePresence>
              </tbody>
            </table>
          </div>
        )}

        <WebhookAuditBulkExportModal
          open={bulkExportOpen}
          allLogs={logs}
          filteredLogs={filteredLogs}
          selectedLogs={selectedLogs}
          onClose={() => setBulkExportOpen(false)}
          onExported={(msg) =>
            showToast(msg, { title: 'Bulk Audit Export Complete', variant: 'SUCCESS' })
          }
        />
      </section>
    </MotionConfig>
  );
};
