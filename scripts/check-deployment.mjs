// Verify the new instance, even when an older revision is still serving traffic.
import { setTimeout as wait } from 'node:timers/promises';

const [origin, environment, revision, timeout = '600'] = process.argv.slice(2);
if (!origin || !environment || !/^[0-9a-f]{40}$/.test(revision) || !/^\d+$/.test(timeout)) {
  throw new Error('Usage: node scripts/check-deployment.mjs ORIGIN ENVIRONMENT COMMIT_SHA [TIMEOUT_SECONDS]');
}
const url = new URL(origin);
if (url.origin !== origin || (url.protocol !== 'https:' && url.hostname !== '127.0.0.1')) {
  throw new Error('Provide an HTTPS origin without a path or trailing slash.');
}

async function request(path, status = 200) {
  const response = await fetch(new URL(path, url), {
    redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(8000),
  });
  if (response.status !== status) throw new Error(`${path} returned HTTP ${response.status}, expected ${status}`);
  return response;
}

async function check() {
  const ready = await (await request('/ready')).json();
  if (ready.status !== 'ready' || ready.dependencies?.database !== 'up') throw new Error('Database unavailable');
  if (ready.environment !== environment) throw new Error('Unexpected environment');
  if (ready.revision !== revision) throw new Error('Waiting for the requested commit');
  const health = await (await request('/health')).json();
  if (health.status !== 'ok' || health.env !== 'production') throw new Error('Production server unavailable');
  if (!(await (await request('/')).text()).includes('id="root"')) throw new Error('Frontend unavailable');
  const api = await (await request('/api/workspaces', 401)).json();
  if (!api.error) throw new Error('Expected an authentication error from the workspace API');
}

const deadline = Date.now() + Number(timeout) * 1000;
while (true) {
  try {
    await check();
    console.log(`Verified ${environment} at ${revision} including PostgreSQL, frontend and API authentication.`);
    break;
  } catch (error) {
    if (Date.now() >= deadline) throw error;
    console.log(error.message);
    await wait(5000);
  }
}
