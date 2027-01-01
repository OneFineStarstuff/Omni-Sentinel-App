import React from 'react';
import { runWormTeeVerificationSweep } from '../services/wormTeeVerificationWatcher';
import { EndpointTelemetryStrip } from '../components/analytics/gsri-monitor/EndpointTelemetryStrip';
import { HealthSummaryPanel } from '../components/analytics/gsri-monitor/HealthSummaryPanel';
import { exportAlertDossierPdf } from '../components/analytics/gsri-monitor/exportUtils';
import {
  ContainmentMetricsStrip,
  MonitorHeader,
  MonitorRbacSessionBar,
  TelemetryAttestationGrid,
  useGsriMonitorState,
  WebhookOpsDeck,
  ZkpRegulatoryCompliancePanel,
} from '../components/monitor';

export const GSRIPQCMonitor: React.FC = () => {
  const m = useGsriMonitorState();

  return (
    <div className="space-y-6">
      <MonitorHeader
        dataSourceKind={m.dataSourceKind}
        wsState={m.wsState}
        audibleEnabled={m.audibleEnabled}
        onToggleWs={() => m.setWsEnabled((prev) => !prev)}
        onVerifyWormTee={() => void runWormTeeVerificationSweep()}
        onToggleAudible={() => m.setAudibleEnabled((prev) => !prev)}
        onRestoreNominal={m.resetToNominal}
      />

      <MonitorRbacSessionBar />

      <EndpointTelemetryStrip
        endpointMode={m.endpointMode}
        wsState={m.wsState}
        wsEnabled={m.wsEnabled}
        pollIntervalMs={m.pollIntervalMs}
        isPollingEndpoints={m.isPollingEndpoints}
        lastEndpointSyncUtc={m.lastEndpointSyncUtc}
        endpointLatencyMs={m.endpointLatencyMs}
        activeTelemetryEndpoint={m.activeTelemetryEndpoint}
        activeAttestationEndpoint={m.activeAttestationEndpoint}
        onPollIntervalChange={m.setPollIntervalMs}
        onToggleWs={() => m.setWsEnabled((prev) => !prev)}
        onPollNow={() => void m.handlePollEndpoints(true)}
      />

      <HealthSummaryPanel
        healthAnomalies={m.healthAnomalies}
        teePcrStatus={m.teePcrStatus}
        verifiedEnclaveCount={m.verifiedEnclaveCount}
        totalEnclaveCount={m.enclaveNodes.length}
        loggerStatus={m.loggerStatus}
        dataSource={m.dataSourceKind}
      />

      <ZkpRegulatoryCompliancePanel
        currentGSRI={m.currentGSRI}
        criticalThreshold={m.criticalThreshold}
        verifiedEnclaveCount={m.verifiedEnclaveCount}
        totalEnclaveCount={m.enclaveNodes.length}
        loggerStatus={m.loggerStatus}
        elapsedMinutes={m.elapsedMinutes}
        lastBatchId={m.lastBatchId}
      />

      <WebhookOpsDeck
        inspectedWebhookRecord={m.inspectedWebhookRecord}
        hmacDrawerOpen={m.hmacDrawerOpen}
        onInspectRecord={m.openInspector}
        onCloseHmacDrawer={() => m.setHmacDrawerOpen(false)}
      />

      <ContainmentMetricsStrip
        liveCSri={m.liveCSri}
        liveSSys={m.liveSSys}
        liveDeltaDrift={m.liveDeltaDrift}
        livePDoom2026={m.livePDoom2026}
      />

      <TelemetryAttestationGrid
        currentGSRI={m.currentGSRI}
        warningThreshold={m.warningThreshold}
        criticalThreshold={m.criticalThreshold}
        chartData={m.chartData}
        dataSourceKind={m.dataSourceKind}
        loggerStatus={m.loggerStatus}
        lastBatchId={m.lastBatchId}
        lastCommitTime={m.lastCommitTime}
        elapsedMinutes={m.elapsedMinutes}
        teePcrStatus={m.teePcrStatus}
        verifiedEnclaveCount={m.verifiedEnclaveCount}
        enclaveNodes={m.enclaveNodes}
        isCommitting={m.isCommitting}
        wormCommitLogs={m.wormCommitLogs}
        alerts={m.alerts}
        selectedAlert={m.selectedAlert}
        onWarningThresholdChange={m.setWarningThreshold}
        onCriticalThresholdChange={m.setCriticalThreshold}
        onCommitNow={m.runOnDemandCommit}
        onSimulatePqcFailure={m.simulatePQCFailure}
        onSimulateTeeMismatch={m.simulateTEEPCRMismatch}
        onSimulateGsriBreach={m.simulateGSRIBreach}
        onExportCsv={m.handleExportCsv}
        onExportJson={m.handleExportJson}
        onExportAlertPdf={exportAlertDossierPdf}
        onCloseAlertModal={() => m.setSelectedAlert(null)}
      />
    </div>
  );
};
