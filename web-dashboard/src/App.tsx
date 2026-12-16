import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Layout } from './components/layout/Layout';
import { EmergencyOverlay } from './components/ui/EmergencyOverlay';
import { ToastProvider } from './components/ui/Toast';
import { ThemeProvider } from './context/ThemeContext';
import { GovernanceProvider } from './context/GovernanceContext';
import { ExecutiveSummary } from './pages/ExecutiveSummary';
import { RiskIndicesPage } from './pages/RiskIndicesPage';
import { ControlDomainsPage } from './pages/ControlDomainsPage';
import { CryptoInfrastructurePage } from './pages/CryptoInfrastructurePage';
import { SDTStressDrills } from './pages/SDTStressDrills';
import { OSCALAndCompliancePage } from './pages/OSCALAndCompliancePage';
import { ConstitutionalInvariantsPage } from './pages/ConstitutionalInvariantsPage';
import { SubmissionPackageBuilderPage } from './pages/SubmissionPackageBuilderPage';
import { LongHorizonArchitecturePage } from './pages/LongHorizonArchitecturePage';
import { GovernanceRoadmap2026_2035Page } from './pages/GovernanceRoadmap2026_2035Page';
import { SystemicRiskTelemetry } from './pages/SystemicRiskTelemetry';
import { ZKAttestation } from './pages/ZKAttestation';
import { PQCLedger } from './pages/PQCLedger';
import { PQCComplianceAudit } from './pages/PQCComplianceAudit';
import { ComplianceRegulatory } from './pages/ComplianceRegulatory';
import { ComplianceRegulatoryMatrixPage } from './pages/ComplianceRegulatoryMatrixPage';
import { GovernanceStacks } from './pages/GovernanceStacks';
import { RAGGovernanceDashboard } from './pages/RAGGovernance';
import { RAGDataSources } from './pages/RAGDataSources';
import { AgentInteroperabilityViewer } from './pages/AgentInteroperability';
import { EthicsAudit } from './pages/EthicsAudit';
import { PromptArchitect } from './pages/PromptArchitect';
import { RiskForecaster } from './pages/RiskForecaster';
import { GSRIPQCMonitor } from './pages/GSRIPQCMonitor';
import { AAPAssurance } from './pages/AAPAssurance';
import { SupervisoryGovernance } from './pages/SupervisoryGovernance';
import { RBACGuard } from './components/auth/RBACGuard';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { NotFound } from './pages/NotFound';

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <GovernanceProvider>
          <ToastProvider>
            <EmergencyOverlay />
            <BrowserRouter>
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
                  <Route path="cryptographic-integrity" element={<CryptoInfrastructurePage />} />
                  <Route path="crypto-infrastructure" element={<CryptoInfrastructurePage />} />
                  <Route path="digital-twin" element={<SDTStressDrills />} />
                  <Route path="scenario-planner" element={<LongHorizonArchitecturePage />} />
                  <Route path="oscal-compliance" element={<OSCALAndCompliancePage />} />
                  <Route
                    path="constitutional"
                    element={
                      <RBACGuard
                        allowedRoles={['REGULATOR', 'AI_SAFETY_ENGINEER']}
                        viewTitle="Bedrock Constitutional Invariants & Apalache/TLC Verifier"
                      >
                        <ConstitutionalInvariantsPage />
                      </RBACGuard>
                    }
                  />
                  <Route path="submission-packages" element={<SubmissionPackageBuilderPage />} />
                  <Route path="long-horizon" element={<LongHorizonArchitecturePage />} />
                  <Route path="governance-roadmap" element={<GovernanceRoadmap2026_2035Page />} />

                  {/* Specialized Telemetry & Existing Routes */}
                  <Route path="telemetry" element={<SystemicRiskTelemetry />} />
                  <Route path="gsri-pqc-monitor" element={<GSRIPQCMonitor />} />
                  <Route path="monitor" element={<GSRIPQCMonitor />} />
                  <Route
                    path="forecaster"
                    element={
                      <RBACGuard
                        allowedRoles={['CHIEF_RISK_OFFICER', 'REGULATOR']}
                        viewTitle="Latent Space Risk Forecaster & Monte Carlo Engine"
                      >
                        <RiskForecaster />
                      </RBACGuard>
                    }
                  />
                  <Route path="prompt-architect" element={<PromptArchitect />} />
                  <Route path="attestation" element={<ZKAttestation />} />
                  <Route path="pqc" element={<PQCLedger />} />
                  <Route path="pqc-audit" element={<PQCComplianceAudit />} />
                  <Route path="compliance" element={<ComplianceRegulatory />} />
                  <Route path="sdt" element={<SDTStressDrills />} />
                  <Route path="stacks" element={<GovernanceStacks />} />
                  <Route path="rag" element={<RAGGovernanceDashboard />} />
                  <Route path="rag-data-sources" element={<RAGDataSources />} />
                  <Route path="rag/sources" element={<RAGDataSources />} />
                  <Route path="eaip" element={<AgentInteroperabilityViewer />} />
                  <Route path="aap-assurance" element={<AAPAssurance />} />
                  <Route path="supervisory-governance" element={<SupervisoryGovernance />} />
                  <Route path="ethics" element={<EthicsAudit />} />

                  <Route path="*" element={<NotFound />} />
                </Route>
              </Routes>
            </BrowserRouter>
          </ToastProvider>
        </GovernanceProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
