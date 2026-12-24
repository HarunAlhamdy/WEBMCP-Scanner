export interface SchemaIssue {
  path: string;
  message: string;
}

const ALLOWED_JSON_LD_KEYS = new Set([
  '@context',
  '@type',
  '@id',
  '@graph',
  'name',
  'url',
  'description',
  'headline',
  'image',
  'logo',
  'sameAs',
  'author',
  'publisher',
  'datePublished',
  'dateModified',
  'mainEntity',
  'mainEntityOfPage',
  'itemListElement',
  'offers',
  'applicationCategory',
  'operatingSystem',
  'featureList',
  'softwareVersion',
  'downloadUrl',
  'installUrl',
  'screenshot',
  'keywords',
  'inLanguage',
  'isPartOf',
  'potentialAction',
  'acceptedAnswer',
  'text',
  'position',
  'item',
  'price',
  'priceCurrency',
  'availability',
]);

export function validateJsonSchemaObject(schema: unknown, path = 'inputSchema'): SchemaIssue[] {
  const issues: SchemaIssue[] = [];
  if (!schema || typeof schema !== 'object' || Array.isArray(schema)) {
    issues.push({ path, message: 'Schema must be a JSON object.' });
    return issues;
  }
  const obj = schema as Record<string, unknown>;
  if (obj.type && obj.type !== 'object' && obj.type !== 'string' && obj.type !== 'number' && obj.type !== 'boolean' && obj.type !== 'array') {
    issues.push({ path: `${path}.type`, message: `Unsupported schema type "${String(obj.type)}".` });
  }
  if (obj.properties !== undefined) {
    if (!obj.properties || typeof obj.properties !== 'object' || Array.isArray(obj.properties)) {
      issues.push({ path: `${path}.properties`, message: 'properties must be an object.' });
    } else {
      for (const [key, value] of Object.entries(obj.properties as Record<string, unknown>)) {
        if (!value || typeof value !== 'object') {
          issues.push({ path: `${path}.properties.${key}`, message: 'Each property schema must be an object.' });
        }
      }
    }
  }
  if (obj.required !== undefined && !Array.isArray(obj.required)) {
    issues.push({ path: `${path}.required`, message: 'required must be an array of property names.' });
  }
  return issues;
}

export function validateToolDefinition(tool: unknown, path = 'tool'): SchemaIssue[] {
  const issues: SchemaIssue[] = [];
  if (!tool || typeof tool !== 'object' || Array.isArray(tool)) {
    return [{ path, message: 'Tool must be an object.' }];
  }
  const obj = tool as Record<string, unknown>;
  if (typeof obj.name !== 'string' || !obj.name.trim()) {
    issues.push({ path: `${path}.name`, message: 'Tool name is required.' });
  } else if (!/^[A-Za-z][A-Za-z0-9._-]*$/.test(obj.name)) {
    issues.push({ path: `${path}.name`, message: 'Tool name should be a stable identifier (letters, numbers, ., _, -).' });
  }
  if (typeof obj.description !== 'string' || obj.description.trim().length < 8) {
    issues.push({ path: `${path}.description`, message: 'Tool description should explain what the tool does.' });
  }
  if (obj.inputSchema !== undefined) {
    issues.push(...validateJsonSchemaObject(obj.inputSchema, `${path}.inputSchema`));
  }
  if (obj.annotations !== undefined && (typeof obj.annotations !== 'object' || Array.isArray(obj.annotations) || !obj.annotations)) {
    issues.push({ path: `${path}.annotations`, message: 'annotations must be an object.' });
  }
  return issues;
}

export function validateMcpManifest(data: unknown): SchemaIssue[] {
  const issues: SchemaIssue[] = [];
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return [{ path: '$', message: 'MCP manifest must be a JSON object.' }];
  }
  const obj = data as Record<string, unknown>;
  const tools = Array.isArray(obj.tools)
    ? obj.tools
    : obj.capabilities && typeof obj.capabilities === 'object'
      ? Object.entries(obj.capabilities as Record<string, unknown>).map(([name, cap]) => ({
          name,
          ...(cap && typeof cap === 'object' ? (cap as object) : {}),
        }))
      : null;
  if (!tools) {
    issues.push({ path: '$.tools', message: 'Manifest should list tools (tools[] or capabilities{}).' });
  } else if (tools.length === 0) {
    issues.push({ path: '$.tools', message: 'Manifest tools list is empty.' });
  } else {
    tools.forEach((tool, i) => issues.push(...validateToolDefinition(tool, `$.tools[${i}]`)));
  }
  return issues;
}

export function validateJsonLd(block: unknown): SchemaIssue[] {
  if (!block || typeof block !== 'object') {
    return [{ path: '$', message: 'JSON-LD must be an object.' }];
  }
  const obj = block as Record<string, unknown>;
  if (obj.__invalid) return [{ path: '$', message: 'JSON-LD is not valid JSON.' }];
  const issues: SchemaIssue[] = [];
  if (!obj['@context']) issues.push({ path: '$.@context', message: 'JSON-LD needs @context.' });
  if (!obj['@type'] && !obj['@graph']) issues.push({ path: '$.@type', message: 'JSON-LD needs @type or @graph.' });
  for (const key of Object.keys(obj)) {
    if (key.startsWith('@')) continue;
    if (!ALLOWED_JSON_LD_KEYS.has(key) && !/^[a-z][A-Za-z0-9]+$/.test(key)) {
      issues.push({ path: `$.${key}`, message: `Unusual JSON-LD property "${key}".` });
    }
  }
  return issues;
}

export function validateLlmsTxt(text: string): SchemaIssue[] {
  const issues: SchemaIssue[] = [];
  const trimmed = text.trim();
  if (!trimmed) return [{ path: '$', message: 'llms.txt is empty.' }];
  if (!/^#\s+\S+/m.test(trimmed)) {
    issues.push({ path: '$', message: 'llms.txt should start with a markdown H1 title.' });
  }
  if (trimmed.length < 40) {
    issues.push({ path: '$', message: 'llms.txt is too short to describe the site.' });
  }
  return issues;
}

const INVENTED_FIX_KEYS = [
  'webmcpVersion',
  'aiScore',
  'agentReady',
  'llmManifest',
  'gptPlugin',
  'openaiTools',
  'modelContextManifest',
];

export function findInventedKeys(text: string): string[] {
  return INVENTED_FIX_KEYS.filter((key) => new RegExp(`["']?${key}["']?\\s*[:=]`).test(text));
}
