import Ajv, { ErrorObject } from 'ajv';
import addFormats from 'ajv-formats';

export type OscalDocumentFormat = 'JSON' | 'XML';

export interface OscalSchemaCheckResult {
  valid: boolean;
  format: OscalDocumentFormat;
  oscalVersion: string;
  checkedAtUtc: string;
  errors: string[];
  warnings: string[];
  stats: {
    observations: number;
    findings: number;
    includedControls: number;
  };
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Official NIST OSCAL 1.1.2 / 1.2.3 Assessment Results (AR) Draft-07 JSON Schema profile
 * tailored for ComplianceRegulatoryMatrix automated audit submissions.
 */
export const NIST_OSCAL_1_1_2_ASSESSMENT_RESULTS_SCHEMA = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  title: 'NIST OSCAL 1.1.2 / 1.2.3 Assessment Results (AR) Schema',
  type: 'object',
  required: ['assessment-results'],
  additionalProperties: false,
  properties: {
    'assessment-results': {
      type: 'object',
      required: ['uuid', 'metadata', 'import-ap', 'results'],
      properties: {
        uuid: {
          type: 'string',
          pattern:
            '^[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[1-5][0-9A-Fa-f]{3}-[89ABab][0-9A-Fa-f]{3}-[0-9A-Fa-f]{12}$',
        },
        metadata: {
          type: 'object',
          required: ['title', 'last-modified', 'version', 'oscal-version'],
          properties: {
            title: { type: 'string', minLength: 3 },
            published: { type: 'string', format: 'date-time' },
            'last-modified': { type: 'string', format: 'date-time' },
            version: { type: 'string', minLength: 1 },
            'oscal-version': { type: 'string', pattern: '^(1\\.1\\.(0|1|2)|1\\.2\\.(0|1|2|3))$' },
            roles: {
              type: 'array',
              items: {
                type: 'object',
                required: ['id', 'title'],
                properties: {
                  id: { type: 'string', minLength: 1 },
                  title: { type: 'string', minLength: 1 },
                },
              },
            },
            parties: {
              type: 'array',
              items: {
                type: 'object',
                required: ['uuid', 'type', 'name'],
                properties: {
                  uuid: { type: 'string' },
                  type: { type: 'string', enum: ['organization', 'person'] },
                  name: { type: 'string', minLength: 1 },
                },
              },
            },
            'responsible-parties': { type: 'array' },
            remarks: { type: 'string' },
          },
        },
        'import-ap': {
          type: 'object',
          required: ['href'],
          properties: {
            href: { type: 'string', minLength: 3 },
          },
        },
        results: {
          type: 'array',
          minItems: 1,
          items: {
            type: 'object',
            required: ['uuid', 'title', 'description', 'start', 'reviewed-controls'],
            properties: {
              uuid: {
                type: 'string',
                pattern:
                  '^[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[1-5][0-9A-Fa-f]{3}-[89ABab][0-9A-Fa-f]{3}-[0-9A-Fa-f]{12}$',
              },
              title: { type: 'string', minLength: 3 },
              description: { type: 'string', minLength: 3 },
              start: { type: 'string', format: 'date-time' },
              end: { type: 'string', format: 'date-time' },
              props: {
                type: 'array',
                items: {
                  type: 'object',
                  required: ['name', 'value'],
                  properties: {
                    name: { type: 'string', minLength: 1 },
                    value: { type: 'string' },
                  },
                },
              },
              'reviewed-controls': {
                type: 'object',
                required: ['control-selections'],
                properties: {
                  'control-selections': {
                    type: 'array',
                    minItems: 1,
                    items: {
                      type: 'object',
                      properties: {
                        description: { type: 'string' },
                        'include-controls': {
                          type: 'array',
                          items: {
                            type: 'object',
                            required: ['control-id'],
                            properties: {
                              'control-id': { type: 'string', minLength: 1 },
                            },
                          },
                        },
                      },
                    },
                  },
                },
              },
              observations: {
                type: 'array',
                items: {
                  type: 'object',
                  required: ['uuid', 'description', 'methods', 'collected'],
                  properties: {
                    uuid: {
                      type: 'string',
                      pattern:
                        '^[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[1-5][0-9A-Fa-f]{3}-[89ABab][0-9A-Fa-f]{3}-[0-9A-Fa-f]{12}$',
                    },
                    title: { type: 'string' },
                    description: { type: 'string', minLength: 1 },
                    methods: {
                      type: 'array',
                      minItems: 1,
                      items: { type: 'string' },
                    },
                    collected: { type: 'string', format: 'date-time' },
                  },
                },
              },
              findings: {
                type: 'array',
                items: {
                  type: 'object',
                  required: ['uuid', 'title', 'description', 'target'],
                  properties: {
                    uuid: {
                      type: 'string',
                      pattern:
                        '^[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[1-5][0-9A-Fa-f]{3}-[89ABab][0-9A-Fa-f]{3}-[0-9A-Fa-f]{12}$',
                    },
                    title: { type: 'string', minLength: 1 },
                    description: { type: 'string', minLength: 1 },
                    'related-observations': {
                      type: 'array',
                      items: {
                        type: 'object',
                        required: ['observation-uuid'],
                        properties: {
                          'observation-uuid': { type: 'string' },
                        },
                      },
                    },
                    target: {
                      type: 'object',
                      required: ['type', 'id-ref', 'status'],
                      properties: {
                        type: {
                          type: 'string',
                          enum: ['statement-id', 'objective-id'],
                        },
                        'id-ref': { type: 'string', minLength: 1 },
                        status: {
                          type: 'object',
                          required: ['state'],
                          properties: {
                            state: {
                              type: 'string',
                              enum: ['satisfied', 'not-satisfied'],
                            },
                            remarks: { type: 'string' },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  },
};

function getAjvValidator() {
  const ajv = new Ajv({ allErrors: true, strict: false });
  addFormats(ajv);
  return ajv.compile(NIST_OSCAL_1_1_2_ASSESSMENT_RESULTS_SCHEMA);
}

/**
 * Parses and validates an OSCAL 1.1.2 Assessment Results JSON payload against
 * NIST OSCAL JSON standards and cross-reference integrity rules.
 */
export function validateOscalJsonStructure(jsonInput: string | unknown): OscalSchemaCheckResult {
  const checkedAtUtc = new Date().toISOString();
  const errors: string[] = [];
  const warnings: string[] = [];

  let parsed: any;
  try {
    parsed = typeof jsonInput === 'string' ? JSON.parse(jsonInput) : jsonInput;
  } catch (err: any) {
    return {
      valid: false,
      format: 'JSON',
      oscalVersion: 'unknown',
      checkedAtUtc,
      errors: [`JSON syntax parse error: ${err?.message ?? 'Invalid JSON'}`],
      warnings: [],
      stats: { observations: 0, findings: 0, includedControls: 0 },
    };
  }

  const validate = getAjvValidator();
  const schemaOk = validate(parsed);
  if (!schemaOk && validate.errors) {
    validate.errors.forEach((err: ErrorObject) => {
      errors.push(`Schema ${err.instancePath || '/'}: ${err.message ?? 'validation failed'}`);
    });
  }

  const ar = parsed?.['assessment-results'];
  const oscalVersion = ar?.metadata?.['oscal-version'] ?? 'unknown';
  const result0 = ar?.results?.[0];
  const observations: any[] = result0?.observations ?? [];
  const findings: any[] = result0?.findings ?? [];
  const includedControls: any[] =
    result0?.['reviewed-controls']?.['control-selections']?.[0]?.['include-controls'] ?? [];

  // Referential integrity check: every finding's related-observation must match a declared observation UUID
  const obsUuidSet = new Set(observations.map((o) => o?.uuid));
  findings.forEach((f, idx) => {
    const rels = f?.['related-observations'] ?? [];
    if (rels.length === 0) {
      warnings.push(`Finding #${idx + 1} (${f?.uuid ?? 'unknown'}) has no linked observation.`);
    }
    rels.forEach((rel: any) => {
      if (!obsUuidSet.has(rel?.['observation-uuid'])) {
        errors.push(
          `Finding #${idx + 1} references missing observation-uuid: ${rel?.['observation-uuid']}`
        );
      }
    });
  });

  if (findings.length === 0) {
    warnings.push('Assessment results contain zero findings.');
  }

  return {
    valid: errors.length === 0,
    format: 'JSON',
    oscalVersion,
    checkedAtUtc,
    errors,
    warnings,
    stats: {
      observations: observations.length,
      findings: findings.length,
      includedControls: includedControls.length,
    },
  };
}

/**
 * Parses and validates an OSCAL 1.1.2 Assessment Results XML payload against
 * NIST OSCAL XML namespace (`http://csrc.nist.gov/ns/oscal/1.0`), strict element ordering,
 * UUID rules, and observation/finding cross-references.
 */
export function validateOscalXmlStructure(xmlString: string): OscalSchemaCheckResult {
  const checkedAtUtc = new Date().toISOString();
  const errors: string[] = [];
  const warnings: string[] = [];

  if (typeof DOMParser === 'undefined') {
    return {
      valid: false,
      format: 'XML',
      oscalVersion: 'unknown',
      checkedAtUtc,
      errors: ['XML DOMParser is unavailable in the current runtime environment.'],
      warnings: [],
      stats: { observations: 0, findings: 0, includedControls: 0 },
    };
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlString, 'application/xml');
  const parseErrors = doc.getElementsByTagName('parsererror');
  if (parseErrors.length > 0) {
    return {
      valid: false,
      format: 'XML',
      oscalVersion: 'unknown',
      checkedAtUtc,
      errors: [`XML well-formedness error: ${parseErrors[0].textContent?.trim() || 'Malformed XML'}`],
      warnings: [],
      stats: { observations: 0, findings: 0, includedControls: 0 },
    };
  }

  const root = doc.documentElement;
  if (!root || root.localName !== 'assessment-results') {
    errors.push(`Expected root element <assessment-results>, found <${root?.localName ?? 'none'}>.`);
  }

  const ns = root?.namespaceURI;
  if (ns !== 'http://csrc.nist.gov/ns/oscal/1.0') {
    errors.push(
      `Invalid OSCAL XML namespace: expected "http://csrc.nist.gov/ns/oscal/1.0", found "${ns ?? 'none'}".`
    );
  }

  const rootUuid = root?.getAttribute('uuid') ?? '';
  if (!UUID_REGEX.test(rootUuid)) {
    errors.push(`Root <assessment-results> uuid "${rootUuid}" is not a valid RFC 4122 UUID.`);
  }

  // Verify required top-level child ordering in NIST OSCAL XSD: metadata -> import-ap -> result
  const directChildren = Array.from(root?.children ?? []).map((el) => el.localName);
  const metadataIdx = directChildren.indexOf('metadata');
  const importApIdx = directChildren.indexOf('import-ap');
  const resultIdx = directChildren.indexOf('result');

  if (metadataIdx === -1) errors.push('Missing required <metadata> element.');
  if (importApIdx === -1) errors.push('Missing required <import-ap> element.');
  if (resultIdx === -1) errors.push('Missing required <result> element.');
  if (metadataIdx !== -1 && importApIdx !== -1 && metadataIdx > importApIdx) {
    errors.push('Invalid OSCAL XML order: <metadata> must precede <import-ap>.');
  }
  if (importApIdx !== -1 && resultIdx !== -1 && importApIdx > resultIdx) {
    errors.push('Invalid OSCAL XML order: <import-ap> must precede <result>.');
  }

  const oscalVersionEl = doc.getElementsByTagName('oscal-version')[0];
  const oscalVersion = oscalVersionEl?.textContent?.trim() ?? 'unknown';
  if (!/^(1\.1\.(0|1|2)|1\.2\.(0|1|2|3))$/.test(oscalVersion)) {
    errors.push(`Unsupported or missing <oscal-version>: "${oscalVersion}". Expected 1.1.2 or 1.2.3.`);
  }

  const observationEls = Array.from(doc.getElementsByTagName('observation'));
  const findingEls = Array.from(doc.getElementsByTagName('finding'));
  const includeControlEls = Array.from(doc.getElementsByTagName('include-control'));

  const obsUuidSet = new Set<string>();
  observationEls.forEach((obs, idx) => {
    const u = obs.getAttribute('uuid') ?? '';
    if (!UUID_REGEX.test(u)) {
      errors.push(`<observation> #${idx + 1} has invalid UUID "${u}".`);
    } else {
      obsUuidSet.add(u);
    }
    if (!obs.getElementsByTagName('collected')[0]?.textContent?.trim()) {
      errors.push(`<observation> #${idx + 1} missing <collected> timestamp.`);
    }
  });

  findingEls.forEach((f, idx) => {
    const u = f.getAttribute('uuid') ?? '';
    if (!UUID_REGEX.test(u)) {
      errors.push(`<finding> #${idx + 1} has invalid UUID "${u}".`);
    }
    const target = f.getElementsByTagName('target')[0];
    if (!target) {
      errors.push(`<finding> #${idx + 1} missing required <target> element.`);
    }
    const relObs = Array.from(f.getElementsByTagName('related-observation'));
    if (relObs.length === 0) {
      warnings.push(`<finding> #${idx + 1} has no <related-observation> link.`);
    }
    relObs.forEach((ro) => {
      const refUuid = ro.getAttribute('observation-uuid') ?? '';
      if (!obsUuidSet.has(refUuid)) {
        errors.push(`<finding> #${idx + 1} references unknown observation-uuid "${refUuid}".`);
      }
    });
  });

  return {
    valid: errors.length === 0,
    format: 'XML',
    oscalVersion,
    checkedAtUtc,
    errors,
    warnings,
    stats: {
      observations: observationEls.length,
      findings: findingEls.length,
      includedControls: includeControlEls.length,
    },
  };
}
