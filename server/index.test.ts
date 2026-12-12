import { db } from './db/client';
import { workspaces, invitations } from './db/schema';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from './index';
const identity = (req: request.Test, uid: string) => req.set('x-test-uid', uid).set('x-test-role', 'staff');
describe('workspace API integration', () => {
  it('rejects missing authentication and unverified identities', async () => {
    const app = await createApp();
    expect((await request(app).get('/api/workspaces')).status).toBe(401);
    expect((await identity(request(app).get('/api/workspaces'), 'unverified').set('x-test-verified','false')).status).toBe(403);
  });
  it('provisions once and isolates persisted personal records even for a global admin', async () => {
    const app = await createApp();
    const uid = `alice-${Date.now()}`;
    const first = await identity(request(app).get('/api/workspaces'),uid);
    const second = await identity(request(app).get('/api/workspaces'),uid);
    expect(first.status).toBe(200); expect(second.body).toEqual(first.body);
    const wid = encodeURIComponent(first.body[0].id);
    const base = `/api/workspaces/${wid}/patients`;
    const created = await identity(request(app).post(base),uid).send({ name:'Alice',age:30,status:'Personal record',department:'' });
    expect(created.status).toBe(201);
    expect((await identity(request(app).get(base),uid)).body[0].name).toBe('Alice');
    const outsider = await identity(request(app).get(base),'outsider').set('x-test-role','super_admin');
    expect(outsider.status).toBe(404);
    expect((await identity(request(app).patch(`${base}/${created.body.id}`),'outsider').send({name:'Changed',age:20,status:'Personal record',department:'',version:1})).status).toBe(404);
    const updated = await identity(request(app).patch(`${base}/${created.body.id}`),uid).send({name:'Alice Updated',age:31,status:'Personal record',department:'',version:1});
    expect(updated.status).toBe(200);
    expect((await identity(request(app).patch(`${base}/${created.body.id}`),uid).send({name:'Stale',age:20,status:'Personal record',department:'',version:1})).status).toBe(409);
    const archived = await identity(request(app).post(`${base}/${created.body.id}/archive`),uid).send({archived:true,version:2});
    expect(archived.status).toBe(200);
    expect((await identity(request(app).get(base),uid)).body).toEqual([]);
    expect((await identity(request(app).get(`${base}?archived=true`),uid)).body).toHaveLength(1);
    expect((await identity(request(app).post(`${base}/${created.body.id}/archive`),uid).send({archived:false,version:3})).status).toBe(200);
    expect((await identity(request(app).post(base),uid).send({name:'Other',age:20,status:'Personal record',department:''})).status).toBe(409);
  });
  it('keeps organizations pending and blocks clinical access and legacy global reads', async () => {
    const app = await createApp(); const uid = `owner-${Date.now()}`;
    const created = await identity(request(app).post('/api/workspaces/organizations'),uid).send({name:'Test Clinic',institutionType:'Clinic',country:'Nigeria',locality:'Lagos',contactEmail:'office@example.com',authority:'I am the institution director.'});
    expect(created.status).toBe(201); expect(created.body.status).toBe('pending');
    expect((await identity(request(app).get(`/api/workspaces/${created.body.id}/patients`),uid)).status).toBe(403);
    expect((await identity(request(app).get('/api/patients'),uid)).status).toBe(410);
    expect((await identity(request(app).get('/api/stats'),uid)).status).toBe(410);
  });
  it('reports database readiness', async () => { expect((await request(await createApp()).get('/ready')).status).toBe(200); });
});

describe('organization invitations end to end', () => {
  it('persists membership only for the invited verified email and makes acceptance idempotent', async () => {
    const app = await createApp(); const uid = `invite-owner-${Date.now()}`;
    const org = await identity(request(app).post('/api/workspaces/organizations'),uid).send({name:'Invitation Clinic',institutionType:'Clinic',country:'Nigeria',locality:'Lagos',contactEmail:'clinic@example.com',authority:'Authorized institution director.'});
    const base = `/api/workspaces/${org.body.id}`;
    expect((await identity(request(app).post(`${base}/invitations`),uid).send({email:'recipient@example.com',role:'staff'})).status).toBe(403);
    // Simulate a recorded operator activation; no self-service approval endpoint exists.
    await db.update(workspaces).set({status:'active'}).where(eq(workspaces.id,org.body.id));
    const invite = await identity(request(app).post(`${base}/invitations`),uid).send({email:'recipient@example.com',role:'staff'});
    expect(invite.status).toBe(201); expect(invite.body.token).toHaveLength(64);
    const [stored] = await db.select().from(invitations).where(eq(invitations.id,invite.body.id));
    expect(stored.tokenHash).not.toBe(invite.body.token);
    const url = `/api/invitations/${invite.body.token}`;
    expect((await identity(request(app).get(url),'wrong-user').set('x-test-email','wrong@example.com')).status).toBe(403);
    const preview = await identity(request(app).get(url),'recipient').set('x-test-email','recipient@example.com');
    expect(preview.body.organizationName).toBe('Invitation Clinic');expect(preview.body.role).toBe('staff');
    for (let i=0;i<2;i++) expect((await identity(request(app).post(url),'recipient').set('x-test-email','recipient@example.com').send({action:'accept'})).status).toBe(200);
    const joined = await identity(request(app).get('/api/workspaces'),'recipient').set('x-test-email','recipient@example.com');
    expect(joined.body.filter((w:{id:string})=>w.id===org.body.id)).toHaveLength(1);
    expect((await identity(request(app).get(`${base}/members`),'recipient')).status).toBe(403);
    expect((await identity(request(app).get(`${base}/patients`),'recipient')).status).toBe(403);
    const roster = await identity(request(app).get(`${base}/members`),uid);
    expect(roster.body.some((m:{uid:string;role:string})=>m.uid==='recipient'&&m.role==='staff')).toBe(true);
    const owner=roster.body.find((m:{uid:string})=>m.uid===uid);
    expect((await identity(request(app).patch(`${base}/members/${owner.id}`),uid).send({recordAccess:'edit'})).status).toBe(200);
    const patient=await identity(request(app).post(`${base}/patients`),uid).send({name:'Organization patient',age:40,status:'Active',department:'Records'});
    expect(patient.status).toBe(201);
    const recipient=roster.body.find((m:{uid:string})=>m.uid==='recipient');
    expect((await identity(request(app).patch(`${base}/members/${recipient.id}`),uid).send({recordAccess:'view'})).status).toBe(200);
    expect((await identity(request(app).get(`${base}/patients`),'recipient')).body[0].name).toBe('Organization patient');
    expect((await identity(request(app).post(`${base}/patients`),'recipient').send({name:'Unauthorized',age:20,status:'Active',department:''})).status).toBe(403);
    expect((await identity(request(app).patch(`${base}/members/${recipient.id}`),uid).send({recordAccess:'none'})).status).toBe(200);
    expect((await identity(request(app).get(`${base}/patients`),'recipient')).status).toBe(403);
  });
  it('rejects revoked and expired links and prevents outsider administration', async()=>{
    const app=await createApp();const uid=`revoke-owner-${Date.now()}`;
    const org=await identity(request(app).post('/api/workspaces/organizations'),uid).send({name:'Second Clinic',institutionType:'Clinic',country:'Nigeria',locality:'Lagos',contactEmail:'second@example.com',authority:'Authorized institution director.'});
    await db.update(workspaces).set({status:'active'}).where(eq(workspaces.id,org.body.id));
    const base=`/api/workspaces/${org.body.id}`;
    expect((await identity(request(app).post(`${base}/invitations`),'outsider').send({email:'person@example.com',role:'admin'})).status).toBe(404);
    const first=await identity(request(app).post(`${base}/invitations`),uid).send({email:'person@example.com',role:'staff'});
    expect((await identity(request(app).post(`${base}/invitations/${first.body.id}/revoke`),uid)).status).toBe(200);
    expect((await identity(request(app).post(`/api/invitations/${first.body.token}`),'person').set('x-test-email','person@example.com').send({action:'accept'})).status).toBe(409);
    const second=await identity(request(app).post(`${base}/invitations`),uid).send({email:'person@example.com',role:'staff'});
    await db.update(invitations).set({expiresAt:new Date(Date.now()-1000)}).where(eq(invitations.id,second.body.id));
    expect((await identity(request(app).post(`/api/invitations/${second.body.token}`),'person').set('x-test-email','person@example.com').send({action:'accept'})).status).toBe(409);
  });
});
