/**
 * Build the Postman collection from each service's OpenAPI document.
 *
 * The collection is generated, never hand-edited: run this after a change to a
 * controller or a DTO. The contract is read from the saved documents in
 * `docs/` (`pnpm gen:api` in the SPA saves the same two files). When a saved
 * document is missing, the script asks the running app for `/api/docs-json`.
 *
 *   cd FlexiAttend-frontend && pnpm gen:api   (saves docs/openapi.*.json)
 *   cd flexi-attend-backend && pnpm docs:postman
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

// The root docs folder, one level above the backend repo.
const OUT_DIR = process.env.POSTMAN_OUT ?? '../docs/postman';

// SPEC_DIR holds the saved contracts; both live one level above this repo.
const SPEC_DIR = process.env.POSTMAN_SPEC_DIR ?? '../docs';

const SERVICES = [
  {
    name: 'auth',
    baseUrl: 'http://localhost:8080/api',
    port: process.env.PORT_AUTH ?? '3001',
    spec: 'openapi.auth.json',
  },
  {
    name: 'attendance',
    baseUrl: 'http://localhost:8080/api',
    port: process.env.PORT_ATTENDANCE ?? '3002',
    spec: 'openapi.attendance.json',
  },
];

const METHOD_ORDER = ['get', 'post', 'put', 'patch', 'delete'];

/** Follow a `$ref` so a DTO schema can be read without a codegen step. */
function resolveSchema(spec, schema) {
  if (!schema) return null;
  const ref = schema.$ref;
  if (!ref) return schema;
  const name = ref.split('/').pop();
  return spec.components?.schemas?.[name] ?? null;
}

/**
 * Swagger writes `@ApiProperty({ example })` on the fields, not on the body,
 * so build the request body from those field examples. A DTO without them
 * still yields a placeholder of the right type.
 */
function exampleFromSchema(spec, schema, depth = 0) {
  const resolved = resolveSchema(spec, schema);
  if (!resolved || depth > 4) return undefined;
  if (resolved.example !== undefined) return resolved.example;
  if (resolved.type === 'array') {
    const item = exampleFromSchema(spec, resolved.items, depth + 1);
    return item === undefined ? [] : [item];
  }
  if (resolved.type === 'object' || resolved.properties) {
    const body = {};
    for (const [key, value] of Object.entries(resolved.properties ?? {})) {
      const sample = exampleFromSchema(spec, value, depth + 1);
      if (sample !== undefined) body[key] = sample;
    }
    return body;
  }
  return undefined;
}

/** OpenAPI operation -> Postman item. */
function toItem(spec, path, method, operation, service) {
  const segments = path.split('/').filter(Boolean);
  const jsonBody = operation.requestBody?.content?.['application/json'];
  const example = jsonBody?.example ?? exampleFromSchema(spec, jsonBody?.schema);
  // A guarded operation sends the token from the collection variable.
  const needsToken = (operation.security ?? []).some((entry) => 'bearer' in entry);
  const header = [{ key: 'Accept', value: 'application/json' }];
  if (needsToken) header.push({ key: 'Authorization', value: 'Bearer {{accessToken}}' });
  if (example) header.push({ key: 'Content-Type', value: 'application/json' });
  const query = (operation.parameters ?? [])
    .filter((p) => p.in === 'query')
    .map((p) => ({ key: p.name, value: '', description: p.description ?? '', disabled: !p.required }));

  return {
    name: `${operation.summary ?? `${method.toUpperCase()} ${path}`}`,
    request: {
      method: method.toUpperCase(),
      header,
      url: {
        raw: `{{baseUrl}}${path}`,
        host: ['{{baseUrl}}'],
        path: segments,
        ...(query.length ? { query } : {}),
      },
      ...(example
        ? {
            body: {
              mode: 'raw',
              raw: JSON.stringify(example, null, 2),
              options: { raw: { language: 'json' } },
            },
          }
        : {}),
      ...(operation.description ? { description: operation.description } : {}),
    },
    response: [],
    ...(service ? { _service: service } : {}),
  };
}

async function fetchSpec(port) {
  const url = `http://127.0.0.1:${port}/api/docs-json`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return response.json();
}

/** Saved contract first, so a rebuild needs no running service. */
async function loadSpec(service) {
  const file = join(SPEC_DIR, service.spec);
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'));
  return fetchSpec(service.port);
}

async function build(service) {
  const spec = await loadSpec(service);
  const items = [];
  for (const [path, operations] of Object.entries(spec.paths ?? {})) {
    for (const method of METHOD_ORDER) {
      if (!operations[method]) continue;
      items.push(toItem(spec, path, method, operations[method], service.name));
    }
  }
  return {
    info: {
      name: spec.info?.title ?? `FlexiAttend - ${service.name}`,
      description: `${spec.info?.description ?? ''} Generated from GET /api/docs-json. Do not hand-edit.`,
      schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
    },
    variable: [
      { key: 'baseUrl', value: service.baseUrl },
      { key: 'accessToken', value: '' },
    ],
    item: [
      {
        name: 'Endpoints',
        item: items,
      },
    ],
  };
}

const written = [];
for (const service of SERVICES) {
  try {
    const collection = await build(service);
    const file = join(OUT_DIR, `flexiattend-${service.name}.postman_collection.json`);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, `${JSON.stringify(collection, null, 2)}\n`);
    const count = collection.item[0].item.length;
    written.push(`${file} (${count} requests)`);
  } catch (error) {
          console.error(`skip ${service.name}: ${error.message}`);
    console.error('  save the contract first: cd FlexiAttend-frontend && pnpm gen:api');
  }
}

if (written.length === 0) {
  console.error('No collection written.');
  process.exitCode = 1;
} else {
  console.log('Postman collections written:');
  for (const line of written) console.log(`  ${line}`);
}
