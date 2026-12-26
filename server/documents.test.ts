import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { maxDocumentBytes } from '../shared/documents';
import { db } from './db/client';
import { memberships, patientDocuments, workspaces, workspacePatients } from './db/schema';
import { cleanPendingDocuments } from './documents';
import * as files from './documentStorage';
import { createApp } from './index';

let app: Awaited<ReturnType<typeof createApp>>;
beforeAll(async () => { app = await createApp(); });
afterEach(() => { vi.restoreAllMocks(); });
const as = (test: request.Test, uid: string) => test.set('x-test-uid', uid).set('x-test-role', 'staff');
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
const pdf = Buffer.from('%PDF-1.7\nSynthetic fixture\n%%EOF\n');
const upload = (path: string, uid: string, bytes = png, name = 'sample.png', mime = 'image/png') =>
  as(request(app).post(path), uid).set('Content-Type', mime).set('X-Document-Name', encodeURIComponent(name))
    .set('X-Document-Category', 'Lab result').send(bytes);

async function fixture(kind = 'personal') {
  const uid = randomUUID(), wid = randomUUID(), pid = randomUUID();
  await db.insert(workspaces).values({ id: wid, kind, name: 'Test', ownerUid: uid });
  await db.insert(memberships).values({ id: randomUUID(), workspaceId: wid, uid, role: 'owner', recordAccess: 'edit' });
  await db.insert(workspacePatients).values({
    workspaceId: wid, id: pid, name: 'Sample', age: 30, status: 'Active', lastUpdated: new Date().toISOString(),
  });
  const base = '/api/workspaces/' + wid;
  return { uid, wid, pid, base, path: base + '/patients/' + pid + '/documents' };
}

describe('patient documents', () => {
  it('persists bytes and metadata, deduplicates retries and audits both operations', async () => {
    const { uid, path, base } = await fixture();
    const first = await upload(path, uid).expect(201);
    const retry = await upload(path, uid).expect(200);
    expect(retry.body).toEqual({ id: first.body.id, duplicate: true });
    const listing = await as(request(app).get(path), uid).expect(200);
    expect(listing.body.documents).toEqual([{
      id: first.body.id, name: 'sample.png', bytes: png.length, category: 'Lab result',
      uploadedBy: uid, createdAt: expect.any(String),
    }]);
    const file = await as(request(app).get(path + '/' + first.body.id), uid).expect(200);
    expect(file.headers['content-disposition']).toContain('attachment');
    expect(file.headers['cache-control']).toContain('no-store');
    expect(file.body).toEqual(png);
    expect((await as(request(app).get(base + '/patients'), uid)).body[0].files).toBe(1);
    const events = await as(request(app).get(base + '/activity'), uid);
    expect(events.body.map((e: {action: string}) => e.action)).toEqual(['document.downloaded', 'document.uploaded']);
    expect(JSON.stringify(events.body)).not.toContain('sample.png');
  });

  it('checks the workspace, patient and current membership on every operation', async () => {
    const { uid, wid, path, pid } = await fixture('organization');
    const viewer = randomUUID();
    await db.insert(memberships).values({ id: viewer, uid: viewer, workspaceId: wid, role: 'staff', recordAccess: 'view' });
    const { body } = await upload(path, uid, pdf, 'report.pdf', 'application/pdf').expect(201);
    const url = path + '/' + body.id;
    await request(app).get(url).expect(401);
    await as(request(app).get(url), uid).set('x-test-verified', 'false').expect(403);
    await as(request(app).get(url), 'outsider').expect(404);
    await as(request(app).get(url.replace(pid, randomUUID())), uid).expect(404);
    const other = await fixture();
    await upload(other.path.replace(other.pid, pid), other.uid).expect(404);
    await as(request(app).get(other.path + '/' + body.id), other.uid).expect(404);
    await as(request(app).get(url), viewer).expect(200);
    await upload(path, viewer).expect(403);
    await db.update(memberships).set({ recordAccess: 'none' }).where(eq(memberships.id, viewer));
    await as(request(app).get(url), viewer).expect(403);
    await as(request(app).get(path), viewer).expect(403);
    await db.update(workspacePatients).set({ archivedAt: new Date() }).where(eq(workspacePatients.id, pid));
    await upload(path, uid).expect(409);
    await as(request(app).get(url), uid).expect(200);
  });

  it('resolves detail links only inside the current workspace and rechecks grants', async () => {
    const { wid, pid, base, uid } = await fixture('organization');
    const path = base + '/patients/' + pid;
    const viewer = randomUUID();
    await db.insert(memberships).values({ id: viewer, workspaceId: wid, uid: viewer, role: 'admin', recordAccess: 'none' });
    await as(request(app).get(path), viewer).expect(403);
    await as(request(app).get(path), 'other').expect(404);
    const personal = await fixture();
    await as(request(app).get(personal.base + '/patients/' + pid), personal.uid).expect(404);
    await db.update(memberships).set({ recordAccess: 'view' }).where(eq(memberships.id, viewer));
    const result = await as(request(app).get(path), viewer).expect(200);
    expect(result.body).toMatchObject({ id: pid, workspaceId: wid, canEdit: false });
    expect(result.headers['cache-control']).toContain('no-store');
    expect((await as(request(app).get(path), uid)).body.canEdit).toBe(true);
    await db.update(memberships).set({ recordAccess: 'none' }).where(eq(memberships.id, viewer));
    await as(request(app).get(path), viewer).expect(403);
  });

  it('rejects mismatched content, unsupported types, oversized files and invalid metadata', async () => {
    const { uid, path } = await fixture();
    await upload(path, uid, pdf).expect(415);
    await upload(path, uid, png, 'example.txt', 'text/plain').expect(415);
    await upload(path, uid, png, 'folder/sample.png').expect(400);
    await upload(path, uid, Buffer.alloc(maxDocumentBytes + 1)).expect(413);
    expect((await as(request(app).get(path), uid)).body.documents).toEqual([]);
  });

  it('withholds rejected files and retries cleanup after storage failure', async () => {
    const { uid, path, pid } = await fixture();
    vi.spyOn(files, 'scanDocument').mockRejectedValueOnce(new Error('offline'));
    const put = vi.spyOn(files.storage, 'put');
    await upload(path, uid).expect(503);
    expect(put).not.toHaveBeenCalled();
    put.mockRejectedValueOnce(new Error('offline'));
    vi.spyOn(files.storage, 'remove').mockRejectedValueOnce(new Error('offline'));
    await upload(path, uid).expect(503);
    expect((await as(request(app).get(path), uid)).body.documents).toEqual([]);
    const [pending] = await db.update(patientDocuments).set({ createdAt: new Date(0) })
      .where(eq(patientDocuments.patientId, pid)).returning();
    await as(request(app).get(path + '/' + pending.id), uid).expect(404);
    await cleanPendingDocuments();
    await upload(path, uid).expect(201);
  });
});
