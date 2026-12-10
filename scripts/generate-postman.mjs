/**
 * Build the Postman collection from each service's OpenAPI document.
 *
 * The collection is generated, never hand-edited: run this after a change to a
 * controller or a DTO. Both apps must be running, because the JSON comes from
 * `GET /api/docs-json`.
 *
 *   pnpm migration:run && pnpm seed      (database, once)
 *   pnpm exec nest start auth-employee   (terminal A)
 *   pnpm exec nest start attendance      (terminal B)
 *   pnpm docs:postman
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

// The root docs folder, one level above the backend repo.
const OUT_DIR = process.env.POSTMAN_OUT ?? '../docs/postman';

const SERVICES = [
  { name: 'auth', baseUrl: 'http://localhost:3001', port: process.env.PORT_AUTH ?? '3001' },
  {
    name: 'attendance',
    baseUrl: 'http://localhost:3002',
    port: process.env.PORT_ATTENDANCE ?? '3002',
  },
];

const METHOD_ORDER = ['get', 'post', 'put', 'patch', 'delete'];

/** OpenAPI operation -> Postman item. */
function toItem(path, method, operation, service) {
  const segments = path.split('/').filter(Boolean);
  const example = operation.requestBody?.content?.['application/json']?.example;
  const query = (operation.parameters ?? [])
    .filter((p) => p.in === 'query')
    .map((p) => ({ key: p.name, value: '', description: p.description ?? '', disabled: !p.required }));

  return {
    name: `${operation.summary ?? `${method.toUpperCase()} ${path}`}`,
    request: {
      method: method.toUpperCase(),
      header: [{ key: 'Accept', value: 'application/json' }],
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

async function build(service) {
  const spec = await fetchSpec(service.port);
  const items = [];
  for (const [path, operations] of Object.entries(spec.paths ?? {})) {
    for (const method of METHOD_ORDER) {
      if (!operations[method]) continue;
      items.push(toItem(path, method, operations[method], service.name));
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
    console.error('  start the app first: pnpm exec nest start <app>');
  }
}

if (written.length === 0) {
  console.error('No collection written.');
  process.exitCode = 1;
} else {
  console.log('Postman collections written:');
  for (const line of written) console.log(`  ${line}`);
}
