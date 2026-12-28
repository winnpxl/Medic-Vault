import { randomUUID } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import request from 'supertest';
import { beforeAll, expect, it } from 'vitest';
import { db } from './db/client';
import { clinicalAssignments, memberships, professionalCredentials, workspacePatients, workspaces } from './db/schema';
import { createApp } from './index';

let app: Awaited<ReturnType<typeof createApp>>;
beforeAll(async () => { app = await createApp(); });
const as = (test: request.Test, uid: string) => test.set('x-test-uid', uid).set('x-test-role', 'staff');
const api = '/api/me/professional';
const future = () => new Date(Date.now() + 86400000);

async function fixture() {
  const uid = randomUUID(), first = randomUUID(), second = randomUUID();
  const one = randomUUID(), two = randomUUID(), other = randomUUID();
  await db.insert(workspaces).values([first, second].map((id, i) => ({
    id, name: i ? 'Second clinic' : 'First clinic', kind: 'organization', ownerUid: randomUUID(),
  })));
  await db.insert(memberships).values([first, second].map(workspaceId => ({
    id: randomUUID(), workspaceId, uid, role: 'staff', practiceStatus: 'active' as const,
  })));
  await db.insert(workspacePatients).values([one, two, other].map(id => ({
    id, workspaceId: id === other ? second : first, name: 'Sample person', age: 30,
    status: 'Active', lastUpdated: new Date().toISOString(),
  })));
  await db.insert(professionalCredentials).values({ uid, status: 'verified', expiresAt: future() });
  const assignment = { workspaceId: first, patientId: one, uid, expiresAt: future() };
  await db.insert(clinicalAssignments).values(assignment);
  const get = () => as(request(app).get(api), uid);
  const check = (workspaceId = first, patientId = one) =>
    as(request(app).post(api + '/check'), uid).send({ workspaceId, patientId });
  return { uid, first, second, one, two, other, assignment, get, check };
}

it('checks the signed-in doctor, practice and specific chart without opening records', async () => {
  const f = await fixture();
  const result = await f.get().expect(200);
  expect(result.headers['cache-control']).toContain('no-store');
  expect(result.body).toEqual({
    credential: 'verified', expiresAt: expect.any(String), checkedAt: expect.any(String),
    practices: [
      { name: 'First clinic', id: f.first, institutionActive: true, membership: 'active', assigned: true, eligible: true },
      { name: 'Second clinic', id: f.second, institutionActive: true, membership: 'active', assigned: false, eligible: false },
    ],
  });
  await f.check().expect(200, { eligible: true });
  await f.check(f.first, f.two).expect(200, { eligible: false });
  await f.check(f.second, f.one).expect(200, { eligible: false });
  await f.check(f.second, f.other).expect(200, { eligible: false });
  await f.check(f.first, randomUUID()).expect(200, { eligible: false });
  const base = '/api/workspaces/' + f.first + '/patients';
  for (const path of [base, base + '/' + f.one, base + '/' + f.one + '/documents']) {
    await as(request(app).get(path), f.uid).expect(403);
  }
  await expect(db.insert(clinicalAssignments).values({ ...f.assignment, patientId: f.other })).rejects.toThrow();
});

it('denies expired, suspended, incomplete and missing credentials and preserves Personal', async () => {
  const f = await fixture();
  const mine = eq(professionalCredentials.uid, f.uid);
  for (const status of ['pending', 'suspended', 'rejected'] as const) {
    await db.update(professionalCredentials).set({ status }).where(mine);
    expect((await f.get()).body.credential).toBe(status);
    await f.check().expect(200, { eligible: false });
  }
  await db.update(professionalCredentials).set({ status: 'verified', expiresAt: null }).where(mine);
  await f.check().expect(200, { eligible: false });
  await db.update(professionalCredentials).set({ expiresAt: new Date(0) }).where(mine);
  expect((await f.get()).body.credential).toBe('expired');
  await f.check().expect(200, { eligible: false });
  await as(request(app).get('/api/workspaces'), f.uid).expect(200);
  await as(request(app).get('/api/workspaces/personal:' + f.uid + '/patients'), f.uid).expect(200, []);
  await db.delete(professionalCredentials).where(mine);
  expect((await f.get()).body.credential).toBe('missing');
  await f.check().expect(200, { eligible: false });
});

it('keeps suspension local to the practice and ignores administrative privileges', async () => {
  const f = await fixture();
  await db.insert(clinicalAssignments).values({ ...f.assignment, workspaceId: f.second, patientId: f.other });
  const mine = and(eq(memberships.uid, f.uid), eq(memberships.workspaceId, f.first));
  await db.update(memberships).set({ practiceStatus: 'suspended', role: 'admin', recordAccess: 'edit' }).where(mine);
  expect((await f.get()).body.practices[0].membership).toBe('suspended');
  await f.check().expect(200, { eligible: false });
  await f.check(f.second, f.other).expect(200, { eligible: true });
  await db.update(memberships).set({ practiceStatus: 'none' }).where(mine);
  await f.check().expect(200, { eligible: false });
  await db.update(memberships).set({ practiceStatus: 'active' }).where(mine);
  await db.update(workspaces).set({ status: 'pending' }).where(eq(workspaces.id, f.first));
  await f.check().expect(200, { eligible: false });
  await db.delete(memberships).where(mine);
  expect((await f.get()).body.practices).toHaveLength(1);
  await f.check().expect(200, { eligible: false });
  expect(await db.select().from(clinicalAssignments).where(eq(clinicalAssignments.workspaceId, f.first))).toHaveLength(0);
});

it('rechecks archived charts, expired assignments and revocation on every request', async () => {
  const f = await fixture();
  const chart = eq(workspacePatients.id, f.one);
  await db.update(workspacePatients).set({ archivedAt: new Date() }).where(chart);
  await f.check().expect(200, { eligible: false });
  await db.update(workspacePatients).set({ archivedAt: null }).where(chart);
  await f.check().expect(200, { eligible: true });
  const assigned = eq(clinicalAssignments.uid, f.uid);
  await db.update(clinicalAssignments).set({ expiresAt: new Date(0) }).where(assigned);
  await f.check().expect(200, { eligible: false });
  await db.update(clinicalAssignments).set({ expiresAt: future(), revokedAt: new Date() }).where(assigned);
  expect((await f.get()).body.practices[0].assigned).toBe(false);
  await f.check().expect(200, { eligible: false });
});

it('rejects unverified and impersonated requests and reveals no other account details', async () => {
  const f = await fixture();
  const target = { workspaceId: f.first, patientId: f.one };
  await f.get().set('x-test-verified', 'false').expect(403);
  await f.check().set('x-test-verified', 'false').expect(403);
  const otherUid = randomUUID();
  const result = await as(request(app).get(api), otherUid).query({ uid: f.uid }).expect(200);
  expect(result.body.practices).toEqual([]);
  expect(result.body.credential).toBe('missing');
  await as(request(app).post(api + '/check'), otherUid).send(target).expect(200, { eligible: false });
  await as(request(app).post(api + '/check'), otherUid).send({ ...target, uid: f.uid }).expect(400);
});

it('keeps a confirmed patient connection independent of the doctor assignment', async () => {
  const f = await fixture();
  const editor = randomUUID(), patient = randomUUID();
  await db.insert(memberships).values({
    id: randomUUID(), workspaceId: f.first, uid: editor, role: 'staff', recordAccess: 'edit',
  });
  const path = '/api/workspaces/' + f.first + '/patients/' + f.two + '/connection';
  const email = patient + '@example.test';
  await as(request(app).post(path), editor).send({ action: 'invite', email, version: 1 }).expect(200);
  const { id } = (await as(request(app).get(path), editor).expect(200)).body;
  await as(request(app).post('/api/me/connections/' + id), patient).set('x-test-email', email)
    .send({ action: 'confirm' }).expect(200);
  await as(request(app).post(path), editor).send({ action: 'approve', id, identityChecked: true }).expect(200);
  await f.check(f.first, f.two).expect(200, { eligible: false });
  await db.insert(clinicalAssignments).values({ ...f.assignment, patientId: f.two });
  await f.check(f.first, f.two).expect(200, { eligible: true });
  await f.check(f.second, f.two).expect(200, { eligible: false });
  await as(request(app).get('/api/workspaces/' + f.first + '/patients/' + f.two), f.uid).expect(403);
});
