export interface Telemetry { s_sys: number; g_sri: number; c_sri: number; a_sri: number; p_sri: number; cgr_i: number; ccr_i: number; delta_prop: number; p_doom_2026: number; p_doom_2035: number; delta_drift: number; delta_oscal: number; }
export interface DomainStatus { id: string; name: string; status: 'NOMINAL' | 'DEGRADED' | 'CRITICAL' | 'WARN' | 'FAIL' | 'CONTAINED'; lastVerified: string; history: number[]; }
export interface Action { id: string; priority: 'CRITICAL' | 'HIGH' | 'MEDIUM'; task: string; assignee: string; }
export interface EWI { id: string; message: string; status: 'GREEN' | 'AMBER' | 'RED'; }
