import { domains, telemetry } from '../data/mockData';

export interface OscalMatrixRowInput {
  id: string;
  frameworkName: string;
  frameworkCode: string;
  jurisdiction: string;
  statutoryClause: string;
  controlDescription: string;
  mappedTelemetryKey: string;
  mappedTelemetryName: string;
  currentValue: number;
  acceptableCeiling: number;
  comparator: '<=' | '>=';
  unit: string;
  status: 'COMPLIANT' | 'WARNING' | 'BREACH';
  cryptographicProof: string;
  automatedRemediation?: string;
}

export interface OscalValidationResult {
  valid: boolean;
  oscalVersion: '1.1.2' | '1.2.3';
  findingCount: number;
  observationCount: number;
  issues: string[];
}

/**
 * Generates a deterministic, RFC 4122-compliant UUID v4 string from an arbitrary seed.
 * Ensures OSCAL 1.1.2 strict UUID schema compatibility across findings, observations, and controls.
 */
export function deterministicUuid(seed: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  let h3 = 0x85ebca6b;
  let h4 = 0xc2b2ae35;

  for (let i = 0; i < seed.length; i++) {
    const ch = seed.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 16777619);
    h2 = Math.imul(h2 ^ (ch + i), 2246822507);
    h3 = Math.imul(h3 ^ (ch << 2), 3266489909);
    h4 = Math.imul(h4 ^ (ch + 17), 668265263);
  }

  const hex =
    (h1 >>> 0).toString(16).padStart(8, '0') +
    (h2 >>> 0).toString(16).padStart(8, '0') +
    (h3 >>> 0).toString(16).padStart(8, '0') +
    (h4 >>> 0).toString(16).padStart(8, '0');

  // Inject RFC 4122 version (4) and variant (8/9/a/b) bits
  const chars = hex.split('');
  chars[12] = '4';
  chars[16] = ['8', '9', 'a', 'b'][parseInt(chars[16], 16) % 4];
  const s = chars.join('');
  return `${s.slice(0, 8)}-${s.slice(8, 12)}-${s.slice(12, 16)}-${s.slice(16, 20)}-${s.slice(20, 32)}`;
}

export function escapeXml(val: string): string {
  return String(val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function getSystemAttestationSummary() {
  const nominalCount = domains.filter((d) => d.status === 'NOMINAL').length;
  const remediatingDomains = domains
    .filter((d) => d.status !== 'NOMINAL')
    .map((d) => `CD-${d.id} (${d.name}: ${d.status})`);

  return {
    overallAttestationState:
      remediatingDomains.length > 0 ? 'ELEVATED_REMEDIATING' : 'FULLY_ATTESTED',
    totalDomains: domains.length,
    nominalDomains: nominalCount,
    rteeEnclaveDensityPct: 98.71,
    activeVulnerability: 'GIEN-ZTAI-02 (Region 4 vTPM Patch 87% Complete)',
    pqcLedgerStandard: 'NIST FIPS 203 (ML-KEM) / FIPS 204 (ML-DSA-87) / FIPS 205 (SLH-DSA)',
    merkleDagRoot: '0x94bfa28e10dcae9081e285a73e512cb849120e6f9919f8e0d9b4c09d81648a07',
    remediatingDomains,
  };
}

export function buildOscalAssessmentResultsJson(rows: OscalMatrixRowInput[]) {
  const nowIso = new Date().toISOString();
  const startIso = new Date(Date.now() - 86400000).toISOString();
  const rootUuid = deterministicUuid('gien-oscal-ar-root-2026');
  const resultUuid = deterministicUuid(`gien-oscal-ar-result-${rows.map((r) => r.id).join('-')}`);
  const orgUuid = deterministicUuid('omni-sentinel-supervisory-authority');
  const assessorUuid = deterministicUuid('gien-continuous-audit-engine');
  const attestation = getSystemAttestationSummary();

  const observations = rows.map((row) => {
    const obsUuid = deterministicUuid(`obs-${row.id}-${row.mappedTelemetryKey}`);
    return {
      uuid: obsUuid,
      title: `Telemetry Observation: ${row.mappedTelemetryName}`,
      description: `Automated continuous sampling of ${row.mappedTelemetryKey}: observed=${row.currentValue} ${row.unit}, policy limit ${row.comparator} ${row.acceptableCeiling} ${row.unit}. Proof: ${row.cryptographicProof}`,
      methods: ['TEST', 'EXAMINE'],
      types: ['finding', 'telemetry-measurement'],
      collected: nowIso,
      props: [
        { name: 'telemetry-key', value: row.mappedTelemetryKey },
        { name: 'observed-value', value: `${row.currentValue} ${row.unit}` },
        { name: 'threshold-limit', value: `${row.comparator} ${row.acceptableCeiling} ${row.unit}` },
        { name: 'pqc-seal', value: row.cryptographicProof },
      ],
      subjects: [
        {
          'subject-uuid': deterministicUuid(`subj-${row.frameworkCode}`),
          type: 'component',
          title: `${row.frameworkName} Control Point (${row.frameworkCode})`,
        },
      ],
    };
  });

  const findings = rows.map((row, idx) => {
    const obsUuid = observations[idx].uuid;
    return {
      uuid: deterministicUuid(`finding-${row.id}-${row.frameworkCode}`),
      title: `${row.frameworkName} (${row.frameworkCode})`,
      description: `${row.statutoryClause} — ${row.controlDescription}`,
      props: [
        { name: 'matrix-row-id', value: row.id },
        { name: 'jurisdiction', value: row.jurisdiction },
        { name: 'cryptographic-proof', value: row.cryptographicProof },
        ...(row.automatedRemediation
          ? [{ name: 'automated-remediation', value: row.automatedRemediation }]
          : []),
      ],
      'related-observations': [{ 'observation-uuid': obsUuid }],
      target: {
        type: 'statement-id',
        'id-ref': row.frameworkCode.toLowerCase(),
        status: {
          state: row.status === 'COMPLIANT' ? 'satisfied' : 'not-satisfied',
          remarks: `Jurisdiction: ${row.jurisdiction} | Observed ${row.mappedTelemetryKey}=${row.currentValue} ${row.unit} (${row.status})`,
        },
      },
    };
  });

  return {
    'assessment-results': {
      uuid: rootUuid,
      metadata: {
        title:
          'GIEN & Omni-Sentinel ComplianceRegulatoryMatrix — OSCAL 1.2.3 Assessment Results',
        published: nowIso,
        'last-modified': nowIso,
        version: '4.2.0',
        'oscal-version': '1.2.3',
        roles: [
          { id: 'assessor', title: 'Automated Continuous Supervisory Assessor' },
          { id: 'system-owner', title: 'Omni-Sentinel Sovereign Governance Plane' },
        ],
        parties: [
          {
            uuid: assessorUuid,
            type: 'organization',
            name: 'GIEN Continuous Telemetry & OSCAL Engine',
          },
          {
            uuid: orgUuid,
            type: 'organization',
            name: 'Omni-Sentinel Cognitive Execution Environment',
          },
        ],
        'responsible-parties': [
          { 'role-id': 'assessor', 'party-uuids': [assessorUuid] },
          { 'role-id': 'system-owner', 'party-uuids': [orgUuid] },
        ],
        remarks:
          'Machine-readable OSCAL 1.2.3 compliance matrix export (backward-compatible with 1.1.2) generated from ComplianceRegulatoryMatrixPage under Protocol SGR-028 and CFE-1.0.',
      },
      'import-ap': {
        href: 'urn:oscal:ap:gien-omni-sentinel-2026:eu-ai-act:dora:nist-ai-rmf:iso-42001:basel:sec-17a4',
      },
      results: [
        {
          uuid: resultUuid,
          title: 'ComplianceRegulatoryMatrix Live Telemetry & Statutory Crosswalk',
          description:
            'Automated cross-jurisdictional evaluation mapping Omni-Sentinel systemic risk telemetry to EU AI Act, DORA, NIST AI RMF, ISO 42001, Basel III/IV, SR 11-7/26-2, SEC Rule 17a-4(f), and GDPR.',
          start: startIso,
          end: nowIso,
          props: [
            { name: 'overall-attestation-state', value: attestation.overallAttestationState },
            { name: 'rtee-enclave-density-pct', value: String(attestation.rteeEnclaveDensityPct) },
            { name: 'merkle-dag-root', value: attestation.merkleDagRoot },
            { name: 'pqc-ledger-standard', value: attestation.pqcLedgerStandard },
            { name: 's_sys', value: String(telemetry.s_sys) },
            { name: 'g_sri', value: String(telemetry.g_sri) },
            { name: 'c_sri', value: String(telemetry.c_sri) },
            { name: 'ccr_i', value: String(telemetry.ccr_i) },
            { name: 'delta_drift', value: String(telemetry.delta_drift) },
            { name: 'delta_oscal', value: String(telemetry.delta_oscal) },
            { name: 'p_doom_2026', value: String(telemetry.p_doom_2026) },
          ],
          'reviewed-controls': {
            'control-selections': [
              {
                description: 'All active ComplianceRegulatoryMatrix regulatory controls.',
                'include-controls': rows.map((r) => ({
                  'control-id': r.frameworkCode.toLowerCase(),
                })),
              },
            ],
          },
          'attestations': [
            {
              'responsible-parties': [{ 'role-id': 'assessor', 'party-uuids': [assessorUuid] }],
              parts: [
                {
                  name: 'pqc-worm-attestation',
                  title: 'NIST FIPS 204 ML-DSA-87 Dual-Signed Matrix Attestation',
                  prose: `Control domains nominal: ${attestation.nominalDomains}/${attestation.totalDomains}. Active advisory: ${attestation.activeVulnerability}.`,
                },
              ],
            },
          ],
          observations,
          findings,
        },
      ],
    },
  };
}

export function buildOscalAssessmentResultsXml(rows: OscalMatrixRowInput[]): string {
  const nowIso = new Date().toISOString();
  const startIso = new Date(Date.now() - 86400000).toISOString();
  const rootUuid = deterministicUuid('gien-oscal-ar-root-2026');
  const resultUuid = deterministicUuid(`gien-oscal-ar-result-${rows.map((r) => r.id).join('-')}`);
  const orgUuid = deterministicUuid('omni-sentinel-supervisory-authority');
  const assessorUuid = deterministicUuid('gien-continuous-audit-engine');
  const attestation = getSystemAttestationSummary();

  const controlSelectionsXml = rows
    .map(
      (r) =>
        `          <include-control control-id="${escapeXml(r.frameworkCode.toLowerCase())}"/>`
    )
    .join('\n');

  const observationsXml = rows
    .map((row) => {
      const obsUuid = deterministicUuid(`obs-${row.id}-${row.mappedTelemetryKey}`);
      const subjUuid = deterministicUuid(`subj-${row.frameworkCode}`);
      return `    <observation uuid="${obsUuid}">
      <title>Telemetry Observation: ${escapeXml(row.mappedTelemetryName)}</title>
      <description><p>${escapeXml(
        `Automated continuous sampling of ${row.mappedTelemetryKey}: observed=${row.currentValue} ${row.unit}, limit ${row.comparator} ${row.acceptableCeiling} ${row.unit}. Proof: ${row.cryptographicProof}`
      )}</p></description>
      <prop name="telemetry-key" value="${escapeXml(row.mappedTelemetryKey)}"/>
      <prop name="observed-value" value="${escapeXml(`${row.currentValue} ${row.unit}`)}"/>
      <prop name="threshold-limit" value="${escapeXml(`${row.comparator} ${row.acceptableCeiling} ${row.unit}`)}"/>
      <prop name="pqc-seal" value="${escapeXml(row.cryptographicProof)}"/>
      <method>TEST</method>
      <method>EXAMINE</method>
      <type>finding</type>
      <subject subject-uuid="${subjUuid}" type="component">
        <title>${escapeXml(row.frameworkName)} Control Point (${escapeXml(row.frameworkCode)})</title>
      </subject>
      <collected>${nowIso}</collected>
    </observation>`;
    })
    .join('\n');

  const findingsXml = rows
    .map((row) => {
      const findingUuid = deterministicUuid(`finding-${row.id}-${row.frameworkCode}`);
      const obsUuid = deterministicUuid(`obs-${row.id}-${row.mappedTelemetryKey}`);
      return `    <finding uuid="${findingUuid}">
      <title>${escapeXml(row.frameworkName)} (${escapeXml(row.frameworkCode)})</title>
      <description><p>${escapeXml(`${row.statutoryClause} — ${row.controlDescription}`)}</p></description>
      <prop name="matrix-row-id" value="${escapeXml(row.id)}"/>
      <prop name="jurisdiction" value="${escapeXml(row.jurisdiction)}"/>
      <prop name="cryptographic-proof" value="${escapeXml(row.cryptographicProof)}"/>
${
  row.automatedRemediation
    ? `      <prop name="automated-remediation" value="${escapeXml(row.automatedRemediation)}"/>\n`
    : ''
}      <related-observation observation-uuid="${obsUuid}"/>
      <target type="statement-id" id-ref="${escapeXml(row.frameworkCode.toLowerCase())}">
        <status state="${row.status === 'COMPLIANT' ? 'satisfied' : 'not-satisfied'}">
          <remarks><p>${escapeXml(
            `Jurisdiction: ${row.jurisdiction} | Observed ${row.mappedTelemetryKey}=${row.currentValue} ${row.unit} (${row.status})`
          )}</p></remarks>
        </status>
      </target>
    </finding>`;
    })
    .join('\n');

  const domainsPropsXml = domains
    .map(
      (d) =>
        `    <prop name="gien-domain-cd-${escapeXml(d.id)}" value="${escapeXml(
          `${d.name}: ${d.status} (${d.lastVerified})`
        )}"/>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<assessment-results xmlns="http://csrc.nist.gov/ns/oscal/1.0" uuid="${rootUuid}">
  <metadata>
    <title>GIEN &amp; Omni-Sentinel ComplianceRegulatoryMatrix — OSCAL 1.2.3 Assessment Results</title>
    <published>${nowIso}</published>
    <last-modified>${nowIso}</last-modified>
    <version>4.2.0</version>
    <oscal-version>1.2.3</oscal-version>
    <role id="assessor">
      <title>Automated Continuous Supervisory Assessor</title>
    </role>
    <role id="system-owner">
      <title>Omni-Sentinel Sovereign Governance Plane</title>
    </role>
    <party uuid="${assessorUuid}" type="organization">
      <name>GIEN Continuous Telemetry &amp; OSCAL Engine</name>
    </party>
    <party uuid="${orgUuid}" type="organization">
      <name>Omni-Sentinel Cognitive Execution Environment</name>
    </party>
    <responsible-party role-id="assessor">
      <party-uuid>${assessorUuid}</party-uuid>
    </responsible-party>
    <responsible-party role-id="system-owner">
      <party-uuid>${orgUuid}</party-uuid>
    </responsible-party>
    <remarks><p>Machine-readable OSCAL 1.2.3 compliance matrix export generated from ComplianceRegulatoryMatrixPage under Protocol SGR-028 and CFE-1.0.</p></remarks>
  </metadata>
  <import-ap href="urn:oscal:ap:gien-omni-sentinel-2026:eu-ai-act:dora:nist-ai-rmf:iso-42001:basel:sec-17a4"/>
  <result uuid="${resultUuid}">
    <title>ComplianceRegulatoryMatrix Live Telemetry &amp; Statutory Crosswalk</title>
    <description><p>Automated cross-jurisdictional evaluation mapping Omni-Sentinel systemic risk telemetry to EU AI Act, DORA, NIST AI RMF, ISO 42001, Basel III/IV, SR 11-7/26-2, SEC Rule 17a-4(f), and GDPR.</p></description>
    <start>${startIso}</start>
    <end>${nowIso}</end>
    <prop name="overall-attestation-state" value="${escapeXml(attestation.overallAttestationState)}"/>
    <prop name="rtee-enclave-density-pct" value="${attestation.rteeEnclaveDensityPct}"/>
    <prop name="merkle-dag-root" value="${escapeXml(attestation.merkleDagRoot)}"/>
    <prop name="pqc-ledger-standard" value="${escapeXml(attestation.pqcLedgerStandard)}"/>
    <prop name="s_sys" value="${telemetry.s_sys}"/>
    <prop name="g_sri" value="${telemetry.g_sri}"/>
    <prop name="c_sri" value="${telemetry.c_sri}"/>
    <prop name="ccr_i" value="${telemetry.ccr_i}"/>
    <prop name="delta_drift" value="${telemetry.delta_drift}"/>
    <prop name="delta_oscal" value="${telemetry.delta_oscal}"/>
    <prop name="p_doom_2026" value="${telemetry.p_doom_2026}"/>
${domainsPropsXml}
    <reviewed-controls>
      <control-selection>
        <description><p>All active ComplianceRegulatoryMatrix regulatory controls.</p></description>
${controlSelectionsXml}
      </control-selection>
    </reviewed-controls>
${observationsXml}
${findingsXml}
  </result>
</assessment-results>`;
}

export function validateOscalAssessmentResults(
  rows: OscalMatrixRowInput[]
): OscalValidationResult {
  const issues: string[] = [];
  const doc = buildOscalAssessmentResultsJson(rows)['assessment-results'];
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

  if (!uuidRegex.test(doc.uuid)) issues.push('Root assessment-results UUID invalid');
  const ver = doc.metadata['oscal-version'];
  if (ver !== '1.1.2' && ver !== '1.2.3') issues.push('OSCAL version mismatch');
  const result = doc.results[0];
  if (!result || !uuidRegex.test(result.uuid)) issues.push('Result UUID invalid');
  if (!result?.observations || result.observations.length !== rows.length) {
    issues.push('Observation count mismatch');
  }
  if (!result?.findings || result.findings.length !== rows.length) {
    issues.push('Finding count mismatch');
  }
  result?.findings.forEach((f, idx) => {
    if (!uuidRegex.test(f.uuid)) issues.push(`Finding[${idx}] invalid UUID`);
    if (!f['related-observations']?.length) {
      issues.push(`Finding[${idx}] missing related-observations`);
    }
  });

  return {
    valid: issues.length === 0,
    oscalVersion: ver === '1.1.2' ? '1.1.2' : '1.2.3',
    findingCount: result?.findings.length ?? 0,
    observationCount: result?.observations.length ?? 0,
    issues,
  };
}
