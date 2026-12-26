import { createHash, randomUUID } from 'node:crypto';
import { and, desc, eq, isNotNull, isNull, lt, sql } from 'drizzle-orm';
import { raw, Router, type Request } from 'express';
import { z } from 'zod';
import { documentCategories, documentType, maxDocumentBytes } from '../shared/documents';
import { db } from './db/client';
import { auditLogs, patientDocuments as docs, workspacePatients as patients } from './db/schema';
import { scanDocument, storage, storageMode } from './documentStorage';
import { HttpError } from './errors';
import { recordAccess, route } from './recordAccess';

export const documentApi = Router();
const base = '/workspaces/:wid/patients/:pid/documents';
const metadata = {
  id: docs.id, name: docs.name, category: docs.category, bytes: docs.bytes,
  uploadedBy: docs.uploadedBy, createdAt: docs.createdAt,
};
const checksum = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');
const patientScope = (req: Request) => and(eq(patients.workspaceId, String(req.params.wid)), eq(patients.id, String(req.params.pid)));
const documentScope = (req: Request) => and(eq(docs.workspaceId, String(req.params.wid)), eq(docs.patientId, String(req.params.pid)));

function event(req: Request, role: string, action: string, documentId: string) {
  return {
    actorUid: req.user!.uid, actorRole: role, action, resourceType: 'workspace',
    resourceId: String(req.params.wid), metadata: { documentId },
  };
}

function matchesSignature(bytes: Buffer, mime: string) {
  if (mime === 'application/pdf') {
    return /^%PDF-\d\.\d/.test(bytes.subarray(0, 8).toString('latin1')) &&
      bytes.subarray(-1024).toString('latin1').trimEnd().endsWith('%%EOF');
  }
  if (mime === 'image/png') {
    return bytes.length >= 45 && bytes.subarray(0, 16).toString('hex') === '89504e470d0a1a0a0000000d49484452' &&
      bytes.subarray(-12).toString('hex') === '0000000049454e44ae426082';
  }
  return mime === 'image/jpeg' && bytes.length > 5 && bytes.subarray(0, 3).toString('hex') === 'ffd8ff' &&
    bytes.subarray(-2).toString('hex') === 'ffd9';
}

documentApi.all([base, base + '/:id'], (_req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  next();
});

documentApi.get(base, route(async (req, res) => {
  await recordAccess(req);
  const [patient] = await db.select({ id: patients.id }).from(patients).where(patientScope(req));
  if (!patient) throw new HttpError(404, 'Record unavailable.');
  const documents = await db.select(metadata).from(docs)
    .where(and(documentScope(req), isNotNull(docs.readyAt))).orderBy(desc(docs.createdAt), docs.id);
  res.json({ documents, storageMode });
}));

// Pending rows are invisible. Keep the key for a later sweep if deletion fails.
async function discardPending(id: string) {
  await db.transaction(async tx => {
    const pending = and(eq(docs.id, id), isNull(docs.readyAt));
    const [row] = await tx.select({ id: docs.id }).from(docs).where(pending).for('update');
    if (!row) return;
    await storage.remove(id);
    await tx.delete(docs).where(pending);
  });
}

export async function cleanPendingDocuments() {
  const cutoff = new Date(Date.now() - 3600000);
  const stale = await db.select({ id: docs.id }).from(docs)
    .where(and(isNull(docs.readyAt), lt(docs.createdAt, cutoff))).limit(100);
  for (const row of stale) {
    await discardPending(row.id).catch(() => console.warn('Document cleanup deferred.'));
  }
}

const parseBytes = raw({ type: ['application/pdf', 'image/jpeg', 'image/png'], limit: maxDocumentBytes, inflate: false });
documentApi.post(base, route(async (req, res) => {
  await recordAccess(req, true);
  const [patient] = await db.select({ archived: patients.archivedAt }).from(patients).where(patientScope(req));
  if (!patient) throw new HttpError(404, 'Record unavailable.');
  if (patient.archived) throw new HttpError(409, 'Restore the record before uploading.');
  if (storageMode === 'disabled') throw new HttpError(503, 'Document storage is not configured.');
  let name: string;
  try { name = decodeURIComponent(req.get('X-Document-Name') || '').trim(); }
  catch { throw new HttpError(400, 'Invalid filename.'); }
  if (!name || name.length > 160 || /[\x00-\x1f\x7f/\\\u202a-\u202e\u2066-\u2069]/.test(name)) {
    throw new HttpError(400, 'Use a simple filename of up to 160 characters.');
  }
  const mime = documentType(name);
  if (!mime || !req.is(mime)) throw new HttpError(415, 'Choose a PDF, JPEG or PNG file.');
  const category = z.enum(documentCategories).parse(req.get('X-Document-Category'));
  await new Promise<void>((resolve, reject) => parseBytes(req, res, error => {
    if (!error) resolve();
    else reject(error.status === 413 ? new HttpError(413, 'Choose a file up to 4 MiB.') : new HttpError(400, 'Unable to read file.'));
  }));
  const bytes: Buffer = req.body;
  if (!Buffer.isBuffer(bytes) || !matchesSignature(bytes, mime)) {
    throw new HttpError(415, 'The file content does not match its format. Choose a valid PDF, JPEG or PNG.');
  }

  const hash = checksum(bytes);
  const id = randomUUID();
  const duplicate = await db.transaction(async tx => {
    const [current] = await tx.select({ id: patients.id }).from(patients)
      .where(and(patientScope(req), isNull(patients.archivedAt))).for('update');
    if (!current) throw new HttpError(409, 'Record unavailable for upload.');
    const existing = await tx.select({ id: docs.id, bytes: docs.bytes, checksum: docs.checksum, ready: docs.readyAt })
      .from(docs).where(documentScope(req));
    const match = existing.find(file => file.checksum === hash);
    if (match?.ready) return match.id;
    if (match) throw new HttpError(409, 'This upload is still processing. Try again later.');
    if (existing.length >= 100 || existing.reduce((sum, file) => sum + file.bytes, bytes.length) > 100 * 1024 * 1024) {
      throw new HttpError(409, 'This record has reached its document limit.');
    }
    await tx.insert(docs).values({
      id, workspaceId: String(req.params.wid), patientId: current.id, name, category,
      mime, bytes: bytes.length, checksum: hash, uploadedBy: req.user!.uid,
    });
  });
  if (duplicate) { res.json({ id: duplicate, duplicate: true }); return; }

  try {
    await scanDocument(bytes);
    await storage.put(id, bytes);
    await db.transaction(async tx => {
      const { role } = await recordAccess(req, true, tx);
      const [updated] = await tx.update(patients).set({
        files: sql`${patients.files} + 1`, lastUpdated: new Date().toISOString(),
      }).where(and(patientScope(req), isNull(patients.archivedAt))).returning({ id: patients.id });
      if (!updated) throw new HttpError(409, 'Record unavailable for upload.');
      const [ready] = await tx.update(docs).set({ readyAt: new Date() })
        .where(and(eq(docs.id, id), isNull(docs.readyAt))).returning({ id: docs.id });
      if (!ready) throw new HttpError(409, 'Upload expired. Try again.');
      await tx.insert(auditLogs).values(event(req, role, 'document.uploaded', id));
    });
    res.status(201).json({ id });
  } catch (error) {
    await discardPending(id).catch(() => console.warn('Document cleanup deferred.'));
    if (error instanceof HttpError) throw error;
    throw new HttpError(503, 'Unable to store the document. Please retry.');
  }
}));

documentApi.get(base + '/:id', route(async (req, res) => {
  await recordAccess(req);
  const [file] = await db.select().from(docs)
    .where(and(documentScope(req), eq(docs.id, String(req.params.id)), isNotNull(docs.readyAt)));
  if (!file) throw new HttpError(404, 'Document unavailable.');
  const bytes = await storage.get(file.id).catch(() => undefined);
  if (!bytes || checksum(bytes) !== file.checksum) throw new HttpError(503, 'Unable to retrieve this document.');
  const { role } = await recordAccess(req);
  await db.insert(auditLogs).values(event(req, role, 'document.downloaded', file.id));
  res.attachment(file.name).type('application/octet-stream').send(bytes);
}));
