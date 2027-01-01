import React from 'react';
import type { DataSourceKind } from '../analytics/gsri-monitor/DataSourceBadge';
import type {
  AlertItem,
  EnclaveAttestationNode,
  GsriChartPoint,
  WormCommitLogRow,
} from '../analytics/gsri-monitor/types';
import { GsriSurveillanceCard } from '../analytics/gsri-monitor/GsriSurveillanceCard';
import { WormLoggerCard } from '../analytics/gsri-monitor/WormLoggerCard';
import { TeeAttestationMatrixTable } from '../analytics/gsri-monitor/TeeAttestationMatrixTable';
import { WormCommitLogsTable } from '../analytics/gsri-monitor/WormCommitLogsTable';
import { IncidentAlertLogPanel } from '../analytics/gsri-monitor/IncidentAlertLogPanel';
import { EmergingContainmentRisksPanel } from '../analytics/gsri-monitor/EmergingContainmentRisksPanel';
import { AlertDossierModal } from '../analytics/gsri-monitor/AlertDossierModal';
import { S3_BUCKET } from './types';

export interface TelemetryAttestationGridProps {
  currentGSRI: number;
  warningThreshold: number;
  criticalThreshold: number;
  chartData: GsriChartPoint[];
  dataSourceKind: DataSourceKind;
  loggerStatus: 'SUCCESS' | 'FAILED' | 'OVERDUE';
  lastBatchId: string;
  lastCommitTime: string;
  elapsedMinutes: number;
  teePcrStatus: 'PCR_MATCH=TRUE' | 'PCR_MATCH=FALSE';
  verifiedEnclaveCount: number;
  enclaveNodes: EnclaveAttestationNode[];
  isCommitting: boolean;
  wormCommitLogs: WormCommitLogRow[];
  alerts: AlertItem[];
  selectedAlert: AlertItem | null;
  onWarningThresholdChange: (val: number) => void;
  onCriticalThresholdChange: (val: number) => void;
  onCommitNow: () => void;
  onSimulatePqcFailure: () => void;
  onSimulateTeeMismatch: () => void;
  onSimulateGsriBreach: () => void;
  onExportCsv: () => void;
  onExportJson: () => void;
  onExportAlertPdf: (alert: AlertItem) => void;
  onCloseAlertModal: () => void;
}

export const TelemetryAttestationGrid: React.FC<TelemetryAttestationGridProps> = React.memo(
  ({
    currentGSRI,
    warningThreshold,
    criticalThreshold,
    chartData,
    dataSourceKind,
    loggerStatus,
    lastBatchId,
    lastCommitTime,
    elapsedMinutes,
    teePcrStatus,
    verifiedEnclaveCount,
    enclaveNodes,
    isCommitting,
    wormCommitLogs,
    alerts,
    selectedAlert,
    onWarningThresholdChange,
    onCriticalThresholdChange,
    onCommitNow,
    onSimulatePqcFailure,
    onSimulateTeeMismatch,
    onSimulateGsriBreach,
    onExportCsv,
    onExportJson,
    onExportAlertPdf,
    onCloseAlertModal,
  }) => {
    return (
      <div data-testid="monitor-telemetry-attestation-grid" className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <GsriSurveillanceCard
            currentGSRI={currentGSRI}
            warningThreshold={warningThreshold}
            criticalThreshold={criticalThreshold}
            chartData={chartData}
            dataSource={dataSourceKind}
            onWarningThresholdChange={onWarningThresholdChange}
            onCriticalThresholdChange={onCriticalThresholdChange}
          />

          <WormLoggerCard
            s3Bucket={S3_BUCKET}
            loggerStatus={loggerStatus}
            lastBatchId={lastBatchId}
            lastCommitTime={lastCommitTime}
            elapsedMinutes={elapsedMinutes}
            teePcrStatus={teePcrStatus}
            verifiedEnclaveCount={verifiedEnclaveCount}
            totalEnclaveCount={enclaveNodes.length}
            isCommitting={isCommitting}
            dataSource={dataSourceKind}
            onCommitNow={onCommitNow}
            onSimulatePqcFailure={onSimulatePqcFailure}
            onSimulateTeeMismatch={onSimulateTeeMismatch}
            onSimulateGsriBreach={onSimulateGsriBreach}
          />
        </div>

        <TeeAttestationMatrixTable
          enclaveNodes={enclaveNodes}
          teePcrStatus={teePcrStatus}
          verifiedEnclaveCount={verifiedEnclaveCount}
          dataSource={dataSourceKind}
        />

        <WormCommitLogsTable
          s3Bucket={S3_BUCKET}
          logs={wormCommitLogs}
          dataSource={dataSourceKind}
        />

        <IncidentAlertLogPanel
          alerts={alerts}
          dataSource={dataSourceKind}
          onExportCsv={onExportCsv}
          onExportJson={onExportJson}
          onExportAlertPdf={onExportAlertPdf}
        />

        <EmergingContainmentRisksPanel />

        <AlertDossierModal
          alert={selectedAlert}
          onClose={onCloseAlertModal}
          onExportPdf={onExportAlertPdf}
        />
      </div>
    );
  }
);

TelemetryAttestationGrid.displayName = 'TelemetryAttestationGrid';
