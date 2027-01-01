import React from 'react';
import { Lock } from 'lucide-react';
import { useGovernance } from '../../context/GovernanceContext';
import { hasRolePermission } from '../../services/rbacTokenService';
import type { WebhookTestDeliveryResponse } from '../../services/vardataApiService';
import { GSRITeeAutomatedAlertMonitor } from '../analytics/GSRITeeAutomatedAlertMonitor';
import { AutomatedMonitoringWebhookDeck } from '../analytics/AutomatedMonitoringWebhookDeck';
import { WebhookRateLimiterPanel } from '../analytics/WebhookRateLimiterPanel';
import { AdminWebhookTestingPanel } from '../analytics/AdminWebhookTestingPanel';
import { WebhookHealthCheckSchedulerWizard } from '../analytics/WebhookHealthCheckSchedulerWizard';
import { WebhookKeyRotationScheduler } from '../analytics/WebhookKeyRotationScheduler';
import { WebhookDailyPdfReportScheduler } from '../analytics/WebhookDailyPdfReportScheduler';
import { WebhookRetryMetricsPanel } from '../analytics/WebhookRetryMetricsPanel';
import { WebhookSummaryStatsCard } from '../analytics/WebhookSummaryStatsCard';
import { WebhookPayloadAnomalyDetector } from '../analytics/WebhookPayloadAnomalyDetector';
import { WebhookMetricsTrendChart } from '../analytics/WebhookMetricsTrendChart';
import { WebhookAuditHistoryPanel } from '../analytics/WebhookAuditHistoryPanel';
import { HmacSignatureInspectorDrawer } from '../analytics/HmacSignatureInspectorDrawer';
import { WebhookThroughputMetricCards } from './WebhookThroughputMetricCards';

export interface WebhookOpsDeckProps {
  inspectedWebhookRecord: WebhookTestDeliveryResponse | null;
  hmacDrawerOpen: boolean;
  onInspectRecord: (record: WebhookTestDeliveryResponse) => void;
  onCloseHmacDrawer: () => void;
}

export const WebhookOpsDeck: React.FC<WebhookOpsDeckProps> = ({
  inspectedWebhookRecord,
  hmacDrawerOpen,
  onInspectRecord,
  onCloseHmacDrawer,
}) => {
  const { userRole } = useGovernance();
  const canDispatch = hasRolePermission(userRole, 'webhook:dispatch');

  return (
    <div data-testid="monitor-webhook-ops-deck" className="space-y-6">
      <GSRITeeAutomatedAlertMonitor />

      <AutomatedMonitoringWebhookDeck />

      <WebhookThroughputMetricCards />

      <WebhookRateLimiterPanel />

      {canDispatch ? (
        <AdminWebhookTestingPanel onInspectRecord={onInspectRecord} />
      ) : (
        <section
          data-testid="webhook-dispatch-restricted-banner"
          className="bg-slate-900 border border-amber-800/60 rounded-xl p-4 font-mono text-xs flex items-center gap-3 text-amber-200"
        >
          <Lock className="w-4 h-4 text-amber-400 shrink-0" />
          <span>
            Webhook dispatch testing requires the <strong>webhook:dispatch</strong> scope (SECOPS or REGULATOR). Current role <strong>{userRole}</strong> has read-only inspection access below.
          </span>
        </section>
      )}

      <WebhookHealthCheckSchedulerWizard />

      <WebhookKeyRotationScheduler />

      <WebhookDailyPdfReportScheduler />

      <WebhookRetryMetricsPanel />

      <WebhookSummaryStatsCard />

      <WebhookPayloadAnomalyDetector onInspectRecord={onInspectRecord} />

      <WebhookMetricsTrendChart />

      <WebhookAuditHistoryPanel onInspectRecord={onInspectRecord} />

      <HmacSignatureInspectorDrawer
        open={hmacDrawerOpen}
        record={inspectedWebhookRecord}
        onClose={onCloseHmacDrawer}
      />
    </div>
  );
};
