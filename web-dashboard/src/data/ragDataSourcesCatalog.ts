export interface VectorDataSource {
  id: string;
  name: string;
  provider: 'PINECONE' | 'MILVUS' | 'PGVECTOR' | 'QDRANT' | 'WEAVIATE' | 'OPENSEARCH' | 'AZURE_AI';
  region: string;
  endpoint: string;
  indexType: 'HNSW' | 'SCaNN' | 'IVF_PQ' | 'FLAT';
  dimension: number;
  metric: 'Cosine' | 'DotProduct' | 'Euclidean';
  totalVectors: number;
  p50LatencyMs: number;
  p95LatencyMs: number;
  p99LatencyMs: number;
  qps: number;
  quarantinedVectors: number;
  driftThreshold: number;
  encryption: string;
  status: 'HEALTHY' | 'DEGRADED' | 'QUARANTINE_LOCKED' | 'SYNCING';
  lastSyncUtc: string;
  embeddingModel: string;
  enclaveAttested: boolean;
}

export const RAG_DATA_SOURCES_STORAGE_KEY = 'omni_sentinel_rag_datasources_v1';
export const RAG_SOURCES_UPDATED_EVENT = 'omni-rag-datasources-updated';

export const INITIAL_RAG_DATA_SOURCES: VectorDataSource[] = [
  {
    id: 'vds-001',
    name: 'Pinecone Global Sovereign Index',
    provider: 'PINECONE',
    region: 'us-east-1 (FedRAMP)',
    endpoint: 'https://sentinel-corp-09.svc.us-east-1.pinecone.io',
    indexType: 'HNSW',
    dimension: 1536,
    metric: 'Cosine',
    totalVectors: 4850200,
    p50LatencyMs: 14.2,
    p95LatencyMs: 28.6,
    p99LatencyMs: 44.1,
    qps: 342,
    quarantinedVectors: 12,
    driftThreshold: 0.35,
    encryption: 'NIST FIPS 140-3 / ML-KEM-1024',
    status: 'HEALTHY',
    lastSyncUtc: '2026-09-22T08:58:12Z',
    embeddingModel: 'text-embedding-3-large',
    enclaveAttested: true,
  },
  {
    id: 'vds-002',
    name: 'Milvus Distributed Swarm Mesh',
    provider: 'MILVUS',
    region: 'europe-west1 (GCP Confidential)',
    endpoint: 'milvus.prod.internal.sentinel:19530',
    indexType: 'SCaNN',
    dimension: 3072,
    metric: 'Cosine',
    totalVectors: 9240100,
    p50LatencyMs: 19.8,
    p95LatencyMs: 41.5,
    p99LatencyMs: 68.3,
    qps: 680,
    quarantinedVectors: 4,
    driftThreshold: 0.30,
    encryption: 'AMD SEV-SNP Memory Encryption',
    status: 'HEALTHY',
    lastSyncUtc: '2026-09-22T08:59:45Z',
    embeddingModel: 'gemini-multimodal-embed-002',
    enclaveAttested: true,
  },
  {
    id: 'vds-003',
    name: 'PostgreSQL pgvector Core Ledger',
    provider: 'PGVECTOR',
    region: 'aws-rds-aurora (us-gov-west-1)',
    endpoint: 'postgresql://db-pgvector.gov.sentinel:5432/vectors',
    indexType: 'HNSW',
    dimension: 768,
    metric: 'Cosine',
    totalVectors: 2180000,
    p50LatencyMs: 24.1,
    p95LatencyMs: 56.2,
    p99LatencyMs: 89.0,
    qps: 185,
    quarantinedVectors: 0,
    driftThreshold: 0.25,
    encryption: 'AWS KMS (AES-256-GCM / PQC)',
    status: 'HEALTHY',
    lastSyncUtc: '2026-09-22T08:55:00Z',
    embeddingModel: 'nomic-embed-text-v1.5',
    enclaveAttested: true,
  },
  {
    id: 'vds-004',
    name: 'Qdrant Dedicated High-Frequency Index',
    provider: 'QDRANT',
    region: 'Frankfurt (Dedicated Cloud)',
    endpoint: 'https://sentinel-qdrant.eu-central.aws.cloud.qdrant.io:6333',
    indexType: 'HNSW',
    dimension: 1024,
    metric: 'DotProduct',
    totalVectors: 1420500,
    p50LatencyMs: 11.4,
    p95LatencyMs: 22.0,
    p99LatencyMs: 36.8,
    qps: 520,
    quarantinedVectors: 1,
    driftThreshold: 0.32,
    encryption: 'Intel TDX Enclave / FIPS 203',
    status: 'HEALTHY',
    lastSyncUtc: '2026-09-22T08:59:10Z',
    embeddingModel: 'bge-large-en-v1.5',
    enclaveAttested: true,
  },
  {
    id: 'vds-005',
    name: 'Weaviate Sovereign Financial Knowledge Graph',
    provider: 'WEAVIATE',
    region: 'Zurich On-Premises Air-Gapped',
    endpoint: 'https://weaviate.ch.internal.sentinel:8080',
    indexType: 'HNSW',
    dimension: 1536,
    metric: 'Cosine',
    totalVectors: 3100400,
    p50LatencyMs: 31.5,
    p95LatencyMs: 64.8,
    p99LatencyMs: 112.4,
    qps: 94,
    quarantinedVectors: 18,
    driftThreshold: 0.28,
    encryption: 'Hardware HSM + ML-DSA-87 WORM',
    status: 'DEGRADED',
    lastSyncUtc: '2026-09-22T08:42:01Z',
    embeddingModel: 'fin-embeddings-v3-inst',
    enclaveAttested: true,
  },
  {
    id: 'vds-006',
    name: 'Amazon Bedrock Knowledge Bases / OpenSearch',
    provider: 'OPENSEARCH',
    region: 'us-west-2 (Oregon)',
    endpoint: 'https://sentinel-kb-search.us-west-2.aoss.amazonaws.com',
    indexType: 'IVF_PQ',
    dimension: 1536,
    metric: 'Cosine',
    totalVectors: 5600000,
    p50LatencyMs: 28.4,
    p95LatencyMs: 51.2,
    p99LatencyMs: 76.9,
    qps: 260,
    quarantinedVectors: 3,
    driftThreshold: 0.35,
    encryption: 'AWS KMS Key (GovCloud)',
    status: 'HEALTHY',
    lastSyncUtc: '2026-09-22T08:57:30Z',
    embeddingModel: 'amazon.titan-embed-text-v1',
    enclaveAttested: true,
  },
];

export function loadRagDataSources(): VectorDataSource[] {
  try {
    const raw = localStorage.getItem(RAG_DATA_SOURCES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // ignore storage errors
  }
  return INITIAL_RAG_DATA_SOURCES;
}

export function saveRagDataSources(sources: VectorDataSource[]) {
  try {
    localStorage.setItem(RAG_DATA_SOURCES_STORAGE_KEY, JSON.stringify(sources));
    window.dispatchEvent(new CustomEvent(RAG_SOURCES_UPDATED_EVENT, { detail: sources }));
  } catch {
    // ignore storage errors
  }
}

export interface PipelineHealthAssessment {
  sourceId: string;
  healthState: 'HEALTHY' | 'LATENCY_WARNING' | 'SYNC_ERROR' | 'CRITICAL_QUARANTINE';
  latencyFlag: boolean;
  syncFlag: boolean;
  syncLagMinutes: number;
  reason: string;
}

const REFERENCE_SYNC_MS = new Date('2026-09-22T09:00:00Z').getTime();

export function evaluateRagPipelineHealth(src: VectorDataSource): PipelineHealthAssessment {
  const syncTs = new Date(src.lastSyncUtc).getTime();
  // Compare against reference window or current time if dynamically synced
  const anchorMs = syncTs > REFERENCE_SYNC_MS ? Date.now() : REFERENCE_SYNC_MS;
  const syncLagMinutes = Math.max(0, Math.round((anchorMs - syncTs) / 60000));

  const latencyFlag = src.p95LatencyMs > 55 || src.p99LatencyMs > 95;
  const syncFlag =
    src.status === 'DEGRADED' ||
    src.status === 'QUARANTINE_LOCKED' ||
    syncLagMinutes > 10 ||
    !src.enclaveAttested;

  if (src.status === 'QUARANTINE_LOCKED') {
    return {
      sourceId: src.id,
      healthState: 'CRITICAL_QUARANTINE',
      latencyFlag,
      syncFlag: true,
      syncLagMinutes,
      reason: `Pipeline quarantined (${src.quarantinedVectors} anomalous vectors isolated).`,
    };
  }

  if (syncFlag && latencyFlag) {
    return {
      sourceId: src.id,
      healthState: 'SYNC_ERROR',
      latencyFlag: true,
      syncFlag: true,
      syncLagMinutes,
      reason: `Ingestion degraded: p99 latency ${src.p99LatencyMs}ms (>95ms SLA) & sync lag ${syncLagMinutes}m.`,
    };
  }

  if (syncFlag) {
    return {
      sourceId: src.id,
      healthState: 'SYNC_ERROR',
      latencyFlag: false,
      syncFlag: true,
      syncLagMinutes,
      reason:
        src.status === 'DEGRADED'
          ? `Pipeline status DEGRADED (sync lag ${syncLagMinutes}m).`
          : `Synchronization lag ${syncLagMinutes}m exceeds 10m SLA.`,
    };
  }

  if (latencyFlag) {
    return {
      sourceId: src.id,
      healthState: 'LATENCY_WARNING',
      latencyFlag: true,
      syncFlag: false,
      syncLagMinutes,
      reason: `Elevated retrieval latency: p95=${src.p95LatencyMs}ms / p99=${src.p99LatencyMs}ms.`,
    };
  }

  return {
    sourceId: src.id,
    healthState: 'HEALTHY',
    latencyFlag: false,
    syncFlag: false,
    syncLagMinutes,
    reason: 'Ingestion stream & enclave attestation within nominal SLA.',
  };
}
