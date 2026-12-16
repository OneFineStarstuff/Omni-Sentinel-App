import React, { useState, useEffect } from 'react';
import {
  FolderSync,
  Calendar,
  FileSpreadsheet,
  FileText,
  Plus,
  RefreshCw,
  ExternalLink,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Users,
} from 'lucide-react';
import {
  googleWorkspaceService,
  GoogleDriveComplianceDoc,
  GoogleCalendarAuditMeeting,
  GoogleSheetsSyncStatus,
} from '../../services/googleWorkspaceService';
import { StatusBadge } from '../ui/StatusBadge';
import { useToast } from '../ui/Toast';

export const GoogleWorkspaceSyncPanel: React.FC = () => {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<'DRIVE' | 'CALENDAR' | 'SHEETS'>('DRIVE');
  const [docs, setDocs] = useState<GoogleDriveComplianceDoc[]>([]);
  const [meetings, setMeetings] = useState<GoogleCalendarAuditMeeting[]>([]);
  const [sheetsStatus, setSheetsStatus] = useState<GoogleSheetsSyncStatus>(
    googleWorkspaceService.getSheetsSyncStatus()
  );
  const [isSyncing, setIsSyncing] = useState(false);
  const [showScheduleModal, setShowScheduleModal] = useState(false);

  // New Meeting Form
  const [meetingSummary, setMeetingSummary] = useState('');
  const [meetingType, setMeetingType] = useState<GoogleCalendarAuditMeeting['meetingType']>('SAFETY_AUDIT');
  const [meetingDate, setMeetingDate] = useState('2026-11-05');
  const [meetingTime, setMeetingTime] = useState('14:00');
  const [attendeeEmail, setAttendeeEmail] = useState('');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    const d = await googleWorkspaceService.getComplianceDocuments();
    const m = await googleWorkspaceService.getScheduledMeetings();
    setDocs(d);
    setMeetings(m);
    setSheetsStatus(googleWorkspaceService.getSheetsSyncStatus());
  };

  const handleSyncNow = async () => {
    setIsSyncing(true);
    try {
      const res = await googleWorkspaceService.triggerLiveSync();
      await loadData();
      showToast(
        `Synchronized ${res.syncedDocs} Drive documents, ${res.scheduledMeetings} Calendar audits, and updated Sheets streaming ledger.`,
        { title: 'Google Workspace Synced', variant: 'SUCCESS' }
      );
    } finally {
      setIsSyncing(false);
    }
  };

  const handleCreateMeeting = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!meetingSummary) return;

    const startDateTime = `${meetingDate}T${meetingTime}:00Z`;
    const endDateTime = `${meetingDate}T${parseInt(meetingTime.split(':')[0]) + 1}:00:00Z`;

    await googleWorkspaceService.scheduleAuditMeeting({
      summary: meetingSummary,
      description: `Omni-Sentinel AI Safety Audit & Supervisory Alignment Review (${meetingType})`,
      startDateTime,
      endDateTime,
      attendees: attendeeEmail ? [attendeeEmail] : ['regulator-liaison@aien.int'],
      meetingType,
    });

    await loadData();
    setShowScheduleModal(false);
    setMeetingSummary('');
    showToast(`Audit meeting scheduled and synced to Google Calendar: ${meetingSummary}`, {
      title: 'Calendar Event Created',
      variant: 'SUCCESS',
    });
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-2xl">
      <div className="p-5 border-b border-slate-800 bg-slate-950/70 flex flex-wrap justify-between items-center gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="bg-blue-950 text-blue-400 font-mono text-[10px] px-2 py-0.5 rounded border border-blue-800 flex items-center gap-1">
              <FolderSync className="w-3 h-3" /> GOOGLE WORKSPACE SYNC ACTIVE
            </span>
            <span className="text-xs text-emerald-400 font-mono flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" /> OAuth 2.0 Attested
            </span>
          </div>
          <h2 className="text-base font-bold text-slate-100 mt-1 flex items-center gap-2">
            PROJECT COMPLIANCE DOCUMENTS & AI SAFETY AUDIT SYNCHRONIZATION
          </h2>
          <p className="text-xs text-slate-400">
            Real-time synchronization across Google Drive (OSCAL/PDFs), Google Calendar (Safety Audits), and Google Sheets (Telemetry Streaming)
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleSyncNow}
            disabled={isSyncing}
            className="bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800 text-white px-3.5 py-1.5 rounded-lg font-mono text-xs font-bold transition-all flex items-center gap-2 shadow-lg shadow-blue-950"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            {isSyncing ? 'SYNCING...' : 'SYNC WORKSPACE'}
          </button>
          <button
            onClick={() => setShowScheduleModal(true)}
            className="bg-emerald-600 hover:bg-emerald-500 text-white px-3.5 py-1.5 rounded-lg font-mono text-xs font-bold transition-all flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" /> SCHEDULE AUDIT
          </button>
        </div>
      </div>

      {/* Workspace App Sub-Navigation */}
      <div className="flex border-b border-slate-800 bg-slate-950/40 text-xs font-mono">
        <button
          onClick={() => setActiveTab('DRIVE')}
          className={`flex items-center gap-2 px-5 py-3 border-b-2 font-bold transition-all ${
            activeTab === 'DRIVE'
              ? 'border-blue-400 text-blue-400 bg-blue-950/20'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <FileText className="w-4 h-4" /> Google Drive Compliance Docs ({docs.length})
        </button>
        <button
          onClick={() => setActiveTab('CALENDAR')}
          className={`flex items-center gap-2 px-5 py-3 border-b-2 font-bold transition-all ${
            activeTab === 'CALENDAR'
              ? 'border-emerald-400 text-emerald-400 bg-emerald-950/20'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Calendar className="w-4 h-4" /> Google Calendar Audits ({meetings.length})
        </button>
        <button
          onClick={() => setActiveTab('SHEETS')}
          className={`flex items-center gap-2 px-5 py-3 border-b-2 font-bold transition-all ${
            activeTab === 'SHEETS'
              ? 'border-amber-400 text-amber-400 bg-amber-950/20'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <FileSpreadsheet className="w-4 h-4" /> Google Sheets Telemetry Stream
        </button>
      </div>

      {/* Tab Contents */}
      <div className="p-5">
        {activeTab === 'DRIVE' && (
          <div className="space-y-3">
            <div className="text-[11px] text-slate-400 flex justify-between items-center mb-1">
              <span>Automatically imported project compliance artifacts verified against PQC WORM ledger:</span>
              <span className="font-mono text-slate-500">Folder: /OmniSentinel/Compliance/2026/</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left text-slate-300 font-mono">
                <thead className="bg-slate-950/80 text-slate-500 text-[10px] uppercase border-b border-slate-800">
                  <tr>
                    <th className="px-4 py-2.5">Document Name</th>
                    <th className="px-4 py-2.5">Regulatory Scope</th>
                    <th className="px-4 py-2.5">Size</th>
                    <th className="px-4 py-2.5">PQC Verification Hash</th>
                    <th className="px-4 py-2.5 text-right">Drive Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {docs.map((doc) => (
                    <tr key={doc.id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-200 flex items-center gap-2">
                          <FileText className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                          <span className="truncate max-w-xs">{doc.name}</span>
                        </div>
                        <div className="text-[10px] text-slate-500">Modified: {new Date(doc.lastModified).toLocaleDateString()}</div>
                      </td>
                      <td className="px-4 py-3 text-cyan-400">{doc.regulatoryFramework}</td>
                      <td className="px-4 py-3 text-slate-400">{(doc.sizeBytes / 1024).toFixed(0)} KB</td>
                      <td className="px-4 py-3 text-slate-400 font-mono text-[11px]">{doc.verifiedPqcHash}</td>
                      <td className="px-4 py-3 text-right">
                        <a
                          href={doc.driveUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-950 text-blue-400 hover:bg-blue-900 border border-blue-800 text-[11px]"
                        >
                          View in Drive <ExternalLink className="w-3 h-3" />
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'CALENDAR' && (
          <div className="space-y-3">
            <div className="text-[11px] text-slate-400 flex justify-between items-center mb-1">
              <span>Upcoming AI safety audit sessions, Supervisory College stress drills, and external model risk reviews:</span>
              <span className="font-mono text-emerald-400">Calendar: c_omnisentinel_supervisory_college</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {meetings.map((m) => (
                <div key={m.id} className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 flex flex-col justify-between">
                  <div>
                    <div className="flex justify-between items-start mb-2">
                      <span className="text-[10px] font-mono bg-emerald-950 text-emerald-400 px-2 py-0.5 rounded border border-emerald-800">
                        {m.meetingType}
                      </span>
                      <StatusBadge status={m.status} size="sm" />
                    </div>
                    <h4 className="text-xs font-bold text-slate-200 line-clamp-2 mb-1.5">{m.summary}</h4>
                    <p className="text-[11px] text-slate-400 line-clamp-3 mb-3">{m.description}</p>
                  </div>
                  <div className="border-t border-slate-800/80 pt-2.5 text-[11px] font-mono text-slate-400 space-y-1">
                    <div className="flex items-center gap-1.5 text-slate-300">
                      <Clock className="w-3 h-3 text-emerald-400" />
                      <span>{new Date(m.startDateTime).toLocaleDateString()} at {new Date(m.startDateTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-slate-500">
                      <Users className="w-3 h-3" />
                      <span>{m.attendees.length} Attendees</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'SHEETS' && (
          <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex justify-between items-center">
              <div>
                <h4 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                  <FileSpreadsheet className="w-4 h-4 text-amber-400" />
                  Live Systemic Telemetry Streaming to Google Sheets
                </h4>
                <p className="text-xs text-slate-400 mt-0.5">
                  Continuous 60-second telemetry streaming feeding quantitative model risk and capital adequacy workbooks
                </p>
              </div>
              <span className="bg-emerald-950 text-emerald-400 font-mono text-xs px-2.5 py-1 rounded border border-emerald-800 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" /> STREAMING NOMINAL
              </span>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="p-3 rounded-lg bg-slate-900 border border-slate-800">
                <span className="text-[10px] text-slate-400 block font-mono">Workbook Title</span>
                <span className="text-xs font-bold text-slate-200 font-mono">{sheetsStatus.sheetTitle}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-900 border border-slate-800">
                <span className="text-[10px] text-slate-400 block font-mono">Last Synced Row</span>
                <span className="text-base font-bold text-cyan-400 font-mono">{sheetsStatus.lastSyncedRow.toLocaleString()}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-900 border border-slate-800">
                <span className="text-[10px] text-slate-400 block font-mono">Total Cells Committed</span>
                <span className="text-base font-bold text-amber-400 font-mono">{sheetsStatus.totalMetricsExported.toLocaleString()}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-900 border border-slate-800">
                <span className="text-[10px] text-slate-400 block font-mono">Last Timestamp (UTC)</span>
                <span className="text-xs font-bold text-slate-300 font-mono">
                  {new Date(sheetsStatus.lastSyncTimestamp).toLocaleTimeString()}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Schedule Meeting Modal */}
      {showScheduleModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-slate-900 border border-slate-700 rounded-xl p-6 max-w-md w-full shadow-2xl">
            <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2 mb-4">
              <Calendar className="w-4 h-4 text-emerald-400" />
              Schedule AI Safety Audit on Google Calendar
            </h3>
            <form onSubmit={handleCreateMeeting} className="space-y-3">
              <div>
                <label className="text-[11px] text-slate-400 font-mono block mb-1">Session Summary</label>
                <input
                  type="text"
                  value={meetingSummary}
                  onChange={(e) => setMeetingSummary(e.target.value)}
                  placeholder="e.g., Q4 Model Risk & Invariant Verification"
                  className="w-full bg-slate-950 border border-slate-700 rounded px-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-blue-400"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] text-slate-400 font-mono block mb-1">Audit Type</label>
                  <select
                    value={meetingType}
                    onChange={(e) => setMeetingType(e.target.value as any)}
                    className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none"
                  >
                    <option value="SAFETY_AUDIT">Safety Audit</option>
                    <option value="SUPERVISORY_COLLEGE">Supervisory College</option>
                    <option value="RED_TEAMING">Red Teaming</option>
                    <option value="BOARD_BRIEFING">Board Briefing</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] text-slate-400 font-mono block mb-1">Date</label>
                  <input
                    type="date"
                    value={meetingDate}
                    onChange={(e) => setMeetingDate(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="text-[11px] text-slate-400 font-mono block mb-1">Invited Attendee Email</label>
                <input
                  type="email"
                  value={attendeeEmail}
                  onChange={(e) => setAttendeeEmail(e.target.value)}
                  placeholder="lead-auditor@regulator.gov"
                  className="w-full bg-slate-950 border border-slate-700 rounded px-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-blue-400"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowScheduleModal(false)}
                  className="px-3 py-1.5 text-xs font-mono text-slate-400 hover:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs font-mono font-bold bg-emerald-600 hover:bg-emerald-500 text-white rounded"
                >
                  Confirm & Sync Calendar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
