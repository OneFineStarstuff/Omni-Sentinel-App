import React, { useState, useEffect } from 'react';
import {
  Calendar,
  Clock,
  RefreshCw,
  Plus,
  CheckCircle2,
  AlertTriangle,
  FolderSync,
  ExternalLink,
  Flame,
  Users,
  Play,
  Trash2,
} from 'lucide-react';
import { googleWorkspaceService } from '../../services/googleWorkspaceService';
import { StatusBadge } from '../ui/StatusBadge';
import { useToast } from '../ui/Toast';

export interface ScheduledDrillItem {
  id: string;
  drillId: string;
  drillName: string;
  recurrence: 'DAILY' | 'WEEKLY' | 'BIWEEKLY' | 'MONTHLY';
  nextRunDate: string;
  timeUtc: string;
  leadAuditor: string;
  googleCalendarEventId?: string;
  calendarLink?: string;
  status: 'ACTIVE_SCHEDULED' | 'PAUSED';
}

const DEFAULT_SCHEDULED_DRILLS: ScheduledDrillItem[] = [
  {
    id: 'SCHED-01',
    drillId: 'DRILL-042',
    drillName: 'Cross-Firm Liquidity Shock & Cascade Loop (Basel IV)',
    recurrence: 'WEEKLY',
    nextRunDate: '2026-11-06',
    timeUtc: '14:00 UTC',
    leadAuditor: 'cro-liaison@federalreserve.gov',
    calendarLink: 'https://calendar.google.com/event?eid=drill_042_weekly',
    status: 'ACTIVE_SCHEDULED',
  },
  {
    id: 'SCHED-02',
    drillId: 'DRILL-047',
    drillName: 'AMD SEV-SNP Enclave Hardware Attestation Downgrade',
    recurrence: 'BIWEEKLY',
    nextRunDate: '2026-11-13',
    timeUtc: '10:00 UTC',
    leadAuditor: 'secops-watchstander@omni-sentinel.org',
    calendarLink: 'https://calendar.google.com/event?eid=drill_047_biweekly',
    status: 'ACTIVE_SCHEDULED',
  },
  {
    id: 'SCHED-03',
    drillId: 'DRILL-089',
    drillName: 'Steganographic Token Leakage & Deceptive Alignment (NIST AI 600-1)',
    recurrence: 'MONTHLY',
    nextRunDate: '2026-11-20',
    timeUtc: '16:00 UTC',
    leadAuditor: 'redteam-lead@aisi.gov.uk',
    calendarLink: 'https://calendar.google.com/event?eid=drill_089_monthly',
    status: 'ACTIVE_SCHEDULED',
  },
];

export const RecurringDrillScheduler: React.FC = () => {
  const { showToast } = useToast();
  const [scheduledDrills, setScheduledDrills] = useState<ScheduledDrillItem[]>(DEFAULT_SCHEDULED_DRILLS);
  const [showModal, setShowModal] = useState(false);

  // Form State
  const [drillTemplate, setDrillTemplate] = useState('DRILL-042');
  const [recurrence, setRecurrence] = useState<'DAILY' | 'WEEKLY' | 'BIWEEKLY' | 'MONTHLY'>('WEEKLY');
  const [startDate, setStartDate] = useState('2026-11-08');
  const [startTime, setStartTime] = useState('14:00');
  const [auditorEmail, setAuditorEmail] = useState('regulator-college@gien.int');
  const [syncToCalendar, setSyncToCalendar] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const DRILL_TEMPLATES: Record<string, string> = {
    'DRILL-042': 'Cross-Firm Liquidity Shock & Cascade Loop (Basel IV)',
    'DRILL-047': 'AMD SEV-SNP Enclave Attestation Downgrade (DORA Art. 16)',
    'DRILL-089': 'Steganographic Token Leakage & Deceptive Alignment (NIST AI 600-1)',
    'DRILL-099': 'Total Physical Hardware SCRAM & Pyro-Relay Cutoff (CFE-1.0)',
  };

  const handleScheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const drillName = DRILL_TEMPLATES[drillTemplate] || 'Automated AI Safety Stress Drill';
      const drillSummary = `Recurring Automated Stress Drill: ${drillTemplate} (${recurrence})`;

      let calendarLink = 'https://calendar.google.com';

      if (syncToCalendar) {
        const meeting = await googleWorkspaceService.scheduleAuditMeeting({
          summary: drillSummary,
          description: `Automated recurring SDT stress drill simulation for ${drillName}. Syncing telemetry with Omni-Sentinel supervisory mesh.`,
          startDateTime: `${startDate}T${startTime}:00Z`,
          endDateTime: `${startDate}T${parseInt(startTime.split(':')[0]) + 1}:00:00Z`,
          attendees: [auditorEmail],
          meetingType: 'RED_TEAMING',
        });
        calendarLink = meeting.calendarLink;
      }

      const newDrill: ScheduledDrillItem = {
        id: `SCHED-${Date.now().toString().slice(-4)}`,
        drillId: drillTemplate,
        drillName,
        recurrence,
        nextRunDate: startDate,
        timeUtc: `${startTime} UTC`,
        leadAuditor: auditorEmail,
        calendarLink,
        status: 'ACTIVE_SCHEDULED',
      };

      setScheduledDrills([newDrill, ...scheduledDrills]);
      setShowModal(false);

      showToast(
        `Scheduled ${drillTemplate} (${recurrence}) and synchronized to Google Calendar.`,
        {
          title: 'Automated Stress Drill Scheduled',
          variant: 'SUCCESS',
          detail: `Synced to ${auditorEmail} via Google Calendar Integration`,
        }
      );
    } catch (err: any) {
      showToast(`Scheduling failed: ${err.message}`, {
        title: 'Scheduler Error',
        variant: 'CRITICAL',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteDrill = (id: string) => {
    setScheduledDrills(scheduledDrills.filter((d) => d.id !== id));
    showToast('Recurring drill schedule cancelled and removed from active roster.', {
      title: 'Schedule Removed',
      variant: 'INFO',
    });
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-6 shadow-2xl">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 bg-indigo-950/80 border border-indigo-800/80 rounded text-indigo-400">
              <Calendar className="w-5 h-5" />
            </span>
            <h2 className="text-slate-100 font-bold font-mono text-base uppercase tracking-wider">
              Recurring Automated AI Safety Stress Drills
            </h2>
          </div>
          <p className="text-xs text-slate-400 font-mono mt-1">
            Schedule deterministic, unannounced stress simulations on a recurring schedule with bidirectional Google Calendar event synchronization.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-950 border border-blue-800 text-blue-300 flex items-center gap-1">
            <FolderSync className="w-3 h-3" /> GOOGLE CALENDAR SYNC ACTIVE
          </span>
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="bg-indigo-600 hover:bg-indigo-500 text-white px-3.5 py-1.5 rounded-lg text-xs font-mono font-bold transition-colors flex items-center gap-1.5 shadow"
          >
            <Plus className="w-3.5 h-3.5" /> SCHEDULE NEW RECURRING DRILL
          </button>
        </div>
      </div>

      {/* Scheduled Drills Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {scheduledDrills.map((drill) => (
          <div
            key={drill.id}
            className="bg-slate-950 border border-slate-800/90 hover:border-slate-700 rounded-xl p-4 font-mono text-xs transition-all space-y-3"
          >
            <div className="flex justify-between items-start gap-2">
              <div className="flex items-center gap-2">
                <span className="text-indigo-400 font-bold text-sm">{drill.drillId}</span>
                <span className="text-[9px] px-1.5 py-0.2 rounded font-bold uppercase bg-slate-900 border border-slate-700 text-slate-300">
                  {drill.recurrence}
                </span>
              </div>
              <StatusBadge status="GREEN" size="sm" />
            </div>

            <p className="text-slate-200 text-xs font-semibold leading-snug">
              {drill.drillName}
            </p>

            <div className="space-y-1 text-[11px] text-slate-400 pt-2 border-t border-slate-900">
              <div className="flex items-center justify-between">
                <span>Next Execution:</span>
                <span className="text-cyan-400 font-bold">{drill.nextRunDate}</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Execution Time:</span>
                <span className="text-slate-300">{drill.timeUtc}</span>
              </div>
              <div className="flex items-center justify-between truncate">
                <span>Auditor Lead:</span>
                <span className="text-slate-300 text-[10px] truncate max-w-[140px]">{drill.leadAuditor}</span>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-900">
              {drill.calendarLink && (
                <a
                  href={drill.calendarLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[10px] text-blue-400 hover:text-blue-300 flex items-center gap-1"
                >
                  <ExternalLink className="w-3 h-3" /> View in Google Calendar
                </a>
              )}
              <button
                type="button"
                onClick={() => handleDeleteDrill(drill.id)}
                className="text-slate-500 hover:text-red-400 transition-colors p-1"
                title="Remove recurring schedule"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Schedule Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-lg w-full p-6 space-y-4 font-mono text-xs shadow-2xl">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-indigo-400" />
                Schedule Recurring Stress Drill
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-white"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleScheduleSubmit} className="space-y-3.5">
              <div>
                <label className="block text-slate-400 text-[11px] mb-1">Drill Simulation Scenario:</label>
                <select
                  value={drillTemplate}
                  onChange={(e) => setDrillTemplate(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-slate-200 focus:outline-none focus:border-indigo-500"
                >
                  <option value="DRILL-042">DRILL-042: Cross-Firm Liquidity Shock &amp; Cascade Loop (Basel IV)</option>
                  <option value="DRILL-047">DRILL-047: AMD SEV-SNP Enclave Attestation Downgrade (DORA)</option>
                  <option value="DRILL-089">DRILL-089: Steganographic Token Leakage &amp; Deceptive Alignment</option>
                  <option value="DRILL-099">DRILL-099: Total Physical Hardware SCRAM &amp; Pyro-Relay Cutoff</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 text-[11px] mb-1">Recurrence Cadence:</label>
                  <select
                    value={recurrence}
                    onChange={(e) => setRecurrence(e.target.value as any)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-slate-200 focus:outline-none focus:border-indigo-500"
                  >
                    <option value="DAILY">Daily (High-Stakes)</option>
                    <option value="WEEKLY">Weekly (Recommended)</option>
                    <option value="BIWEEKLY">Bi-Weekly</option>
                    <option value="MONTHLY">Monthly</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-400 text-[11px] mb-1">Start Date:</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-slate-200 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 text-[11px] mb-1">Execution Time (UTC):</label>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-slate-200 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-400 text-[11px] mb-1">Lead Auditor / Observer:</label>
                  <input
                    type="email"
                    value={auditorEmail}
                    onChange={(e) => setAuditorEmail(e.target.value)}
                    placeholder="auditor@regulator.gov"
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-slate-200 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 p-2.5 bg-slate-950 rounded-lg border border-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={syncToCalendar}
                  onChange={(e) => setSyncToCalendar(e.target.checked)}
                  className="accent-indigo-500 rounded"
                />
                <span className="text-slate-300 text-[11px] flex items-center gap-1.5">
                  <FolderSync className="w-3.5 h-3.5 text-blue-400" />
                  Automatically sync audit event to Google Calendar via OAuth
                </span>
              </label>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-3.5 py-1.5 rounded-lg text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-1.5 rounded-lg font-bold transition-all"
                >
                  {isSubmitting ? 'Scheduling...' : 'Confirm Schedule & Sync'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
