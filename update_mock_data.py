import os

filepath = "/app/applet/web-dashboard/src/data/mockData.ts"
content = """import { Telemetry, DomainStatus, Action, EWI } from '../types';

export const telemetry: Telemetry = {
  s_sys: 0.925, g_sri: 0.650, c_sri: 0.880, a_sri: 0.510, p_sri: 0.440, cgr_i: 0.890, ccr_i: 0.650, delta_prop: 0.145,
  p_doom_2026: 0.0125, p_doom_2035: 0.0450, delta_drift: 0.078, delta_oscal: -0.015
};

export const domains: DomainStatus[] = [
  { id: '01', name: 'Constitutional Invariants', status: 'DEGRADED', lastVerified: '2026-09-03T01:10Z', history: [1,2,1,1,2,6,8] },
  { id: '02', name: 'Zero-Trust Attestation', status: 'FAIL', lastVerified: '2026-09-03T01:10Z', history: [3,4,5,6,5,8,10] },
  { id: '03', name: 'zkML Proof Pipeline', status: 'WARN', lastVerified: '2026-09-03T01:11Z', history: [1,1,1,2,1,5,7] },
  { id: '04', name: 'PQC Ledger Integrity', status: 'NOMINAL', lastVerified: '2026-09-03T01:11Z', history: [0,0,0,0,0,0,0] },
  { id: '05', name: 'OSCAL Compliance Engine', status: 'NOMINAL', lastVerified: '2026-09-03T01:10Z', history: [1,1,1,1,1,1,2] },
  { id: '06', name: 'Supervisory Digital Twin', status: 'WARN', lastVerified: '2026-09-03T01:11Z', history: [2,2,1,2,2,6,7] },
  { id: '07', name: 'Compute Governance Allocation', status: 'CONTAINED', lastVerified: '2026-09-03T01:11Z', history: [3,3,4,3,3,9,10] },
  { id: '08', name: 'Autonomous Agent Containment', status: 'CONTAINED', lastVerified: '2026-09-03T01:11Z', history: [1,1,1,1,1,8,10] },
  { id: '09', name: 'Vulnerability Remediation', status: 'FAIL', lastVerified: '2026-09-03T01:05Z', history: [5,5,5,4,5,9,10] },
  { id: '10', name: 'Guardian Attestation Registry', status: 'WARN', lastVerified: '2026-09-03T01:11Z', history: [1,1,1,1,1,4,5] }
];

export const recommendedActions: Action[] = [
  { id: 'A0', priority: 'CRITICAL', task: 'EMERGENCY: TIER 1 BREACH - ACTIVATE KILL-SWITCH AND QUARANTINE VPCs', assignee: 'Omni-Sentinel Core (AUTONOMOUS)' },
  { id: 'A1', priority: 'CRITICAL', task: 'Transition to ELEVATED compute-governance mode. Hysteresis locked for 4h.', assignee: 'System Controller' },
  { id: 'A2', priority: 'CRITICAL', task: 'Revoke RTEE Attestations for compromised nodes in Region 4.', assignee: 'Infrastructure' },
  { id: 'A3', priority: 'HIGH', task: 'Halt all non-governance proof generation. Reroute throughput to semantic firewalls.', assignee: 'StaR-MoE Router' }
];

export const ewis: EWI[] = [
  { id: 'EWI-000', message: 'TIER 1 CONTAINMENT BREACH DETECTED - S_sys > 0.85', status: 'RED' },
  { id: 'EWI-001', message: 'ELEVATED MODE ACTIVE - Quorum Override Engaged', status: 'RED' },
  { id: 'EWI-002', message: 'Autonomous Agent Semantic Leakage Detected (DRILL-047 Profile)', status: 'RED' },
  { id: 'EWI-003', message: 'zkML Proving Latency Spiking (P99 > 3.5s) due to containment proofs', status: 'AMBER' }
];
"""

with open(filepath, "w") as f:
    f.write(content)

print("Updated mockData.ts for Tier 1 Breach")
