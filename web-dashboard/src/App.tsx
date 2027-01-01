import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Layout } from './components/layout/Layout';
import { EmergencyOverlay } from './components/ui/EmergencyOverlay';
import { ToastProvider } from './components/ui/Toast';
import { ThemeProvider } from './context/ThemeContext';
import { GovernanceProvider } from './context/GovernanceContext';
import { RBACGuard } from './components/auth/RBACGuard';
import { ErrorBoundary } from './components/ui/ErrorBoundary';

function lazyNamed<TKey extends string>(
  loader: () => Promise<{ [K in TKey]: React.ComponentType }>,
  exportName: TKey
): React.LazyExoticComponent<React.ComponentType> {
  return lazy(() =>
    loader().then((module) => ({
      default: module[exportName],
    }))
  );
}

// Primary GIEN Architecture Pages & Top-Level Routes (Code-Split)
const ExecutiveSummary = lazyNamed(() => import('./pages/ExecutiveSummary'), 'ExecutiveSummary');
const RiskIndicesPage = lazyNamed(() => import('./pages/RiskIndicesPage'), 'RiskIndicesPage');
const ControlDomainsPage = lazyNamed(() => import('./pages/ControlDomainsPage'), 'ControlDomainsPage');
const CryptoInfrastructurePage = lazyNamed(() => import('./pages/CryptoInfrastructurePage'), 'CryptoInfrastructurePage');
const SDTStressDrills = lazyNamed(() => import('./pages/SDTStressDrills'), 'SDTStressDrills');
const OSCALAndCompliancePage = lazyNamed(() => import('./pages/OSCALAndCompliancePage'), 'OSCALAndCompliancePage');
const ConstitutionalInvariantsPage = lazyNamed(() => import('./pages/ConstitutionalInvariantsPage'), 'ConstitutionalInvariantsPage');
const SubmissionPackageBuilderPage = lazyNamed(() => import('./pages/SubmissionPackageBuilderPage'), 'SubmissionPackageBuilderPage');
const LongHorizonArchitecturePage = lazyNamed(() => import('./pages/LongHorizonArchitecturePage'), 'LongHorizonArchitecturePage');
const GovernanceRoadmap2026_2035Page = lazyNamed(() => import('./pages/GovernanceRoadmap2026_2035Page'), 'GovernanceRoadmap2026_2035Page');
const SystemicRiskTelemetry = lazyNamed(() => import('./pages/SystemicRiskTelemetry'), 'SystemicRiskTelemetry');
const ZKAttestation = lazyNamed(() => import('./pages/ZKAttestation'), 'ZKAttestation');
const PQCLedger = lazyNamed(() => import('./pages/PQCLedger'), 'PQCLedger');
const PQCComplianceAudit = lazyNamed(() => import('./pages/PQCComplianceAudit'), 'PQCComplianceAudit');
const ComplianceRegulatory = lazyNamed(() => import('./pages/ComplianceRegulatory'), 'ComplianceRegulatory');
const ComplianceRegulatoryMatrixPage = lazyNamed(() => import('./pages/ComplianceRegulatoryMatrixPage'), 'ComplianceRegulatoryMatrixPage');
const GovernanceStacks = lazyNamed(() => import('./pages/GovernanceStacks'), 'GovernanceStacks');
const RAGGovernanceDashboard = lazyNamed(() => import('./pages/RAGGovernance'), 'RAGGovernanceDashboard');
const RAGDataSources = lazyNamed(() => import('./pages/RAGDataSources'), 'RAGDataSources');
const AgentInteroperabilityViewer = lazyNamed(() => import('./pages/AgentInteroperability'), 'AgentInteroperabilityViewer');
const EthicsAudit = lazyNamed(() => import('./pages/EthicsAudit'), 'EthicsAudit');
const PromptArchitect = lazyNamed(() => import('./pages/PromptArchitect'), 'PromptArchitect');
const RiskForecaster = lazyNamed(() => import('./pages/RiskForecaster'), 'RiskForecaster');
const GSRIPQCMonitor = lazyNamed(() => import('./pages/GSRIPQCMonitor'), 'GSRIPQCMonitor');
const AAPAssurance = lazyNamed(() => import('./pages/AAPAssurance'), 'AAPAssurance');
const SupervisoryGovernance = lazyNamed(() => import('./pages/SupervisoryGovernance'), 'SupervisoryGovernance');
const WebAuthnKeyManagementPage = lazyNamed(() => import('./pages/WebAuthnKeyManagementPage'), 'WebAuthnKeyManagementPage');
const NotFound = lazyNamed(() => import('./pages/NotFound'), 'NotFound');

export const RouteLoadingFallback: React.FC = () => (
  <div
    data-testid="route-loading-fallback"
    className="min-h-[320px] flex items-center justify-center p-8"
  >
    <div className="bg-slate-900/90 border border-cyan-900/70 rounded-xl px-6 py-4 flex items-center gap-3 font-mono text-xs text-cyan-300 shadow-lg">
      <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 animate-ping shrink-0" />
      <span>Loading governance module...</span>
    </div>
  </div>
);

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <GovernanceProvider>
          <ToastProvider>
            <EmergencyOverlay />
            <BrowserRouter>
              <Suspense fallback={<RouteLoadingFallback />}>
                <Routes>
                  <Route path="/" element={<Layout />}>
                    {/* Primary GIEN Architecture Pages & Top-Level Routes */}
                    <Route index element={<ExecutiveSummary />} />
                    <Route path="dashboard" element={<ExecutiveSummary />} />
                    <Route path="risk-indices" element={<RiskIndicesPage />} />
                    <Route path="compliance" element={<ComplianceRegulatory />} />
                    <Route path="compliance-matrix" element={<ComplianceRegulatoryMatrixPage />} />
                    <Route path="compliance/matrix" element={<ComplianceRegulatoryMatrixPage />} />
                    <Route path="governance-stacks" element={<GovernanceStacks />} />
                    <Route path="control-domains" element={<ControlDomainsPage />} />
                    <Route
                      path="cryptographic-integrity"
                      element={
                        <RBACGuard
                          allowedRoles={['SECOPS', 'AUDITOR', 'REGULATOR']}
                          requiredScopes={['monitoring:read']}
                          viewTitle="Cryptographic Integrity & PQC Verification"
                        >
                          <CryptoInfrastructurePage />
                        </RBACGuard>
                      }
                    />
                    <Route
                      path="crypto-infrastructure"
                      element={
                        <RBACGuard
                          allowedRoles={['SECOPS', 'AUDITOR', 'REGULATOR']}
                          requiredScopes={['monitoring:read']}
                          viewTitle="Cryptographic Infrastructure & Hardware Trust"
                        >
                          <CryptoInfrastructurePage />
                        </RBACGuard>
                      }
                    />
                    <Route path="digital-twin" element={<SDTStressDrills />} />
                    <Route path="scenario-planner" element={<LongHorizonArchitecturePage />} />
                    <Route
                      path="oscal-compliance"
                      element={
                        <RBACGuard
                          allowedRoles={['REGULATOR', 'AUDITOR', 'CHIEF_RISK_OFFICER']}
                          requiredScopes={['export:download']}
                          viewTitle="OSCAL 1.2.3 Compliance History & Regulatory Exports"
                        >
                          <OSCALAndCompliancePage />
                        </RBACGuard>
                      }
                    />
                    <Route
                      path="constitutional"
                      element={
                        <RBACGuard
                          allowedRoles={['REGULATOR', 'AI_SAFETY_ENGINEER']}
                          requiredScopes={['monitoring:read']}
                          viewTitle="Bedrock Constitutional Invariants & Apalache/TLC Verifier"
                        >
                          <ConstitutionalInvariantsPage />
                        </RBACGuard>
                      }
                    />
                    <Route
                      path="submission-packages"
                      element={
                        <RBACGuard
                          allowedRoles={['REGULATOR', 'CHIEF_RISK_OFFICER', 'AUDITOR']}
                          requiredScopes={['export:download']}
                          viewTitle="Regulatory Submission Package Builder & Export Vault"
                        >
                          <SubmissionPackageBuilderPage />
                        </RBACGuard>
                      }
                    />
                    <Route path="long-horizon" element={<LongHorizonArchitecturePage />} />
                    <Route path="governance-roadmap" element={<GovernanceRoadmap2026_2035Page />} />

                    {/* Specialized Telemetry, Monitoring & Protected Export Routes */}
                    <Route
                      path="telemetry"
                      element={
                        <RBACGuard
                          allowedRoles={['SECOPS', 'CHIEF_RISK_OFFICER', 'REGULATOR', 'AUDITOR']}
                          requiredScopes={['monitoring:read']}
                          viewTitle="Systemic Risk Telemetry Stream"
                        >
                          <SystemicRiskTelemetry />
                        </RBACGuard>
                      }
                    />
                    <Route
                      path="gsri-pqc-monitor"
                      element={
                        <RBACGuard
                          allowedRoles={['SECOPS', 'CHIEF_RISK_OFFICER', 'REGULATOR']}
                          requiredScopes={['monitoring:read', 'webhook:inspect']}
                          viewTitle="G-SRI, TEE/TPM Monitor, Webhook Testing & HMAC Inspector"
                        >
                          <GSRIPQCMonitor />
                        </RBACGuard>
                      }
                    />
                    <Route
                      path="monitor"
                      element={
                        <RBACGuard
                          allowedRoles={['SECOPS', 'CHIEF_RISK_OFFICER', 'REGULATOR']}
                          requiredScopes={['monitoring:read', 'webhook:inspect']}
                          viewTitle="G-SRI, TEE/TPM Monitor, Webhook Testing & HMAC Inspector"
                        >
                          <GSRIPQCMonitor />
                        </RBACGuard>
                      }
                    />
                    <Route
                      path="forecaster"
                      element={
                        <RBACGuard
                          allowedRoles={['CHIEF_RISK_OFFICER', 'REGULATOR']}
                          requiredScopes={['monitoring:read']}
                          viewTitle="Latent Space Risk Forecaster & Monte Carlo Engine"
                        >
                          <RiskForecaster />
                        </RBACGuard>
                      }
                    />
                    <Route path="prompt-architect" element={<PromptArchitect />} />
                    <Route
                      path="attestation"
                      element={
                        <RBACGuard
                          allowedRoles={['SECOPS', 'REGULATOR', 'AUDITOR', 'CHIEF_RISK_OFFICER']}
                          requiredScopes={['zkp:verify']}
                          viewTitle="Zero-Knowledge Proof Attestation & Regulatory Verifier"
                        >
                          <ZKAttestation />
                        </RBACGuard>
                      }
                    />
                    <Route
                      path="pqc"
                      element={
                        <RBACGuard
                          allowedRoles={['SECOPS', 'AUDITOR', 'REGULATOR']}
                          requiredScopes={['monitoring:read']}
                          viewTitle="Post-Quantum Cryptographic WORM Ledger"
                        >
                          <PQCLedger />
                        </RBACGuard>
                      }
                    />
                    <Route
                      path="pqc-audit"
                      element={
                        <RBACGuard
                          allowedRoles={['AUDITOR', 'SECOPS', 'REGULATOR']}
                          requiredScopes={['export:download']}
                          viewTitle="PQC Compliance Audit & Evidence Export Console"
                        >
                          <PQCComplianceAudit />
                        </RBACGuard>
                      }
                    />
                    <Route path="sdt" element={<SDTStressDrills />} />
                    <Route path="stacks" element={<GovernanceStacks />} />
                    <Route path="rag" element={<RAGGovernanceDashboard />} />
                    <Route path="rag-data-sources" element={<RAGDataSources />} />
                    <Route path="rag/sources" element={<RAGDataSources />} />
                    <Route path="eaip" element={<AgentInteroperabilityViewer />} />
                    <Route path="aap-assurance" element={<AAPAssurance />} />
                    <Route path="supervisory-governance" element={<SupervisoryGovernance />} />
                    <Route path="security-keys" element={<WebAuthnKeyManagementPage />} />
                    <Route path="ethics" element={<EthicsAudit />} />

                    <Route path="*" element={<NotFound />} />
                  </Route>
                </Routes>
              </Suspense>
            </BrowserRouter>
          </ToastProvider>
        </GovernanceProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
