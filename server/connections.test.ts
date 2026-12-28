import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { beforeAll, expect, it } from 'vitest';
import { db } from './db/client';
import { auditLogs, memberships, patientConnections, workspacePatients, workspaces } from './db/schema';
import { createApp } from './index';

let app: Awaited<ReturnType<typeof createApp>>;
beforeAll(async () => { app = await createApp(); });

const inbox = '/api/me/connections';
const as = (test: request.Test, uid: string, email = uid + '@example.test') =>
  test.set('x-test-uid', uid).set('x-test-role', 'staff').set('x-test-email', email);

async function fixture() {
  const editor = randomUUID(), user = randomUUID(), wid = randomUUID(), pid = randomUUID();
  const email = user + '@example.test';
  await db.insert(workspaces).values({ id: wid, kind: 'organization', name: 'Sample clinic', ownerUid: editor,
    details: { locality: 'City', country: 'Country', authority: 'Private' } });
  await db.insert(memberships).values({ id: editor, workspaceId: wid, uid: editor, role: 'owner', recordAccess: 'edit' });
  await db.insert(workspacePatients).values([pid, pid + '2'].map(id => ({
    id, workspaceId: wid, name: 'Same name', age: 30, status: 'Active', lastUpdated: new Date().toISOString(),
  })));
  const chart = '/api/workspaces/' + wid + '/patients/' + pid;
  const path = chart + '/connection';
  const read = () => as(request(app).get(path), editor);
  const send = (body: object) => as(request(app).post(path), editor).send(body);
  const invite = async () => {
    await send({ action: 'invite', email: email.toUpperCase(), version: 1 }).expect(200);
    return (await read().expect(200)).body.id as string;
  };
  const reply = (id: string, action: string) => as(request(app).post(inbox + '/' + id), user).send({ action });
  const approve = (id: string) => send({ action: 'approve', id, identityChecked: true });
  const personal = () => as(request(app).get(inbox), user);
  return { editor, user, email, wid, pid, path, chart, read, send, invite, reply, approve, personal };
}

it('requires a verified recipient, confirmation and a separate identity check without sharing records', async () => {
  const f = await fixture();
  const id = await f.invite();
  const result = await f.personal().expect(200);
  expect(result.headers['cache-control']).toContain('no-store');
  expect(result.body).toEqual([{ id, clinic: 'Sample clinic', location: 'City, Country', expiresAt: expect.any(String), status: 'invited' }]);
  await f.personal().set('x-test-verified', 'false').expect(403);
  await f.approve(id).expect(409);
  await f.reply(id, 'confirm').expect(200);
  await f.send({ action: 'approve', id }).expect(400);
  await f.approve(id).expect(200);
  expect((await f.personal()).body[0].status).toBe('connected');
  await as(request(app).get(f.chart), f.user).expect(404);
  await as(request(app).get(f.chart + '/documents'), f.user).expect(404);
  expect((await as(request(app).get('/api/workspaces'), f.user)).body.map((w: {kind: string}) => w.kind)).toEqual(['personal']);
  await as(request(app).get(inbox), randomUUID(), f.email).expect(200, []);
  await f.reply(id, 'withdraw').expect(200);
  await f.personal().expect(200, []);
  expect((await f.read()).body).toBeNull();
  const events = await db.select().from(auditLogs).where(eq(auditLogs.resourceId, id)).orderBy(auditLogs.id);
  expect(events.map(e => e.action)).toEqual(['connection.invite', 'connection.confirm', 'connection.approve', 'connection.withdraw']);
  expect(JSON.stringify(events)).not.toContain(f.email);
});

it('keeps ambiguous charts independent and rejects another account, duplicate claims and stale invitations', async () => {
  const f = await fixture();
  const id = await f.invite();
  await as(request(app).get(inbox), randomUUID()).expect(200, []);
  await as(request(app).post(inbox + '/' + id), randomUUID()).send({ action: 'confirm' }).expect(404);
  await as(request(app).post(f.chart + '2/connection'), f.editor).send({ action: 'invite', email: f.email, version: 1 }).expect(409);
  await f.reply(id, 'review').expect(200);
  expect((await f.read()).body.status).toBe('review');
  await f.approve(id).expect(409);
  await f.reply(id, 'confirm').expect(409);
  await as(request(app).get(f.chart), f.editor).expect(200);
  await f.send({ action: 'cancel', id }).expect(200);
  const second = await f.invite();
  expect(second).not.toBe(id);
  await f.reply(id, 'confirm').expect(404);
  const results = await Promise.all([f.reply(second, 'confirm'), f.reply(second, 'review')]);
  expect(results.map(r => r.status).sort()).toEqual([200, 409]);
});

it('rechecks the institution and edit grant, and allows withdrawal after suspension', async () => {
  const f = await fixture();
  const id = await f.invite();
  await f.reply(id, 'confirm').expect(200);
  await db.update(memberships).set({ recordAccess: 'view' }).where(eq(memberships.id, f.editor));
  await f.read().expect(403);
  await f.approve(id).expect(403);
  await db.update(memberships).set({ recordAccess: 'edit' }).where(eq(memberships.id, f.editor));
  await db.update(workspaces).set({ status: 'pending' }).where(eq(workspaces.id, f.wid));
  await f.approve(id).expect(403);
  expect((await f.personal()).body[0].status).toBe('unavailable');
  await f.reply(id, 'withdraw').expect(200);
});

it('blocks expired invitations, edits after confirmation and archived charts', async () => {
  const f = await fixture();
  const first = await f.invite();
  await db.update(patientConnections).set({ expiresAt: new Date(0) }).where(eq(patientConnections.id, first));
  expect((await f.personal()).body[0].status).toBe('expired');
  await f.reply(first, 'confirm').expect(409);
  await f.reply(first, 'withdraw').expect(200);
  const second = await f.invite();
  await f.reply(second, 'confirm').expect(200);
  await db.update(workspacePatients).set({ version: 2 }).where(eq(workspacePatients.id, f.pid));
  await f.approve(second).expect(409);
  await f.send({ action: 'cancel', id: second }).expect(200);
  await db.update(workspacePatients).set({ archivedAt: new Date() }).where(eq(workspacePatients.id, f.pid));
  await f.send({ action: 'invite', email: f.email, version: 2 }).expect(409);
});
