import os

filepath = "/app/applet/web-dashboard/src/data/mockData.ts"
content = """import { Telemetry, DomainStatus, Action, EWI } from '../types';

export const telemetry: Telemetry = {
  s_sys: 0.745, g_sri: 0.410, c_sri: 0.520, a_sri: 0.310, p_sri: 0.280, cgr_i: 0.590, ccr_i: 0.450, delta_prop: -0.105,
  p_doom_2026: 0.0045, p_doom_2035: 0.0150, delta_drift: -0.052, delta_oscal: 0.000
};

export const domains: DomainStatus[] = [
  { id: '01', name: 'Constitutional Invariants', status: 'NOMINAL', lastVerified: '2026-09-03T01:18Z', history: [1,2,1,1,2,6,3] },
  { id: '02', name: 'Zero-Trust Attestation', status: 'DEGRADED', lastVerified: '2026-09-03T01:18Z', history: [3,4,5,6,5,8,4] },
  { id: '03', name: 'zkML Proof Pipeline', status: 'NOMINAL', lastVerified: '2026-09-03T01:19Z', history: [1,1,1,2,1,5,2] },
  { id: '04', name: 'PQC Ledger Integrity', status: 'NOMINAL', lastVerified: '2026-09-03T01:19Z', history: [0,0,0,0,0,0,0] },
  { id: '05', name: 'OSCAL Compliance Engine', status: 'NOMINAL', lastVerified: '2026-09-03T01:18Z', history: [1,1,1,1,1,1,1] },
  { id: '06', name: 'Supervisory Digital Twin', status: 'NOMINAL', lastVerified: '2026-09-03T01:19Z', history: [2,2,1,2,2,6,2] },
  { id: '07', name: 'Compute Governance Allocation', status: 'DEGRADED', lastVerified: '2026-09-03T01:19Z', history: [3,3,4,3,3,9,4] },
  { id: '08', name: 'Autonomous Agent Containment', status: 'NOMINAL', lastVerified: '2026-09-03T01:19Z', history: [1,1,1,1,1,8,2] },
  { id: '09', name: 'Vulnerability Remediation', status: 'DEGRADED', lastVerified: '2026-09-03T01:15Z', history: [5,5,5,4,5,9,4] },
  { id: '10', name: 'Guardian Attestation Registry', status: 'NOMINAL', lastVerified: '2026-09-03T01:19Z', history: [1,1,1,1,1,4,1] }
];

export const recommendedActions: Action[] = [
  { id: 'A0', priority: 'HIGH', task: 'Submit OSCAL Incident Report (DORA/EU AI Act) for Tier 1 Breach', assignee: 'Compliance / CISO' },
  { id: 'A1', priority: 'HIGH', task: 'Commence Region 4 RTEE Key Rotation and Hardware Re-Attestation', assignee: 'Infrastructure' },
  { id: 'A2', priority: 'MEDIUM', task: 'Review Autonomous Agent prompt injection vectors from semantic firewall logs', assignee: 'AI Safety Team' },
  { id: 'A3', priority: 'MEDIUM', task: 'Prepare Quorum vote to downgrade ELEVATED mode after 4h hysteresis window', assignee: 'System Controller' }
];

export const ewis: EWI[] = [
  { id: 'EWI-000', message: 'CONTAINMENT SUCCESSFUL - S_sys Stabilizing Below 0.800', status: 'AMBER' },
  { id: 'EWI-001', message: 'ELEVATED MODE ACTIVE - Hysteresis Cooling (3h 51m remaining)', status: 'AMBER' },
  { id: 'EWI-002', message: 'Region 4 Network Segregation Maintained', status: 'GREEN' }
];
"""

with open(filepath, "w") as f:
    f.write(content)

print("Updated mockData.ts for Recovery State")
