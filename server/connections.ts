import { randomUUID } from 'node:crypto';
import { Router, type Request } from 'express';
import { and, eq, isNull, ne, or } from 'drizzle-orm';
import { z } from 'zod';
import type { ConnectionState } from '../shared/connections';
import { db, type Db } from './db/client';
import { auditLogs, patientConnections as links, workspacePatients as charts, workspaces } from './db/schema';
import { HttpError } from './errors';
import { recordAccess, route } from './recordAccess';

export const connectionApi = Router();
const chartPath = '/workspaces/:wid/patients/:pid/connection';
const inbox = '/me/connections';
const unavailable = () => new HttpError(404, 'Connection unavailable.');
const changed = () => new HttpError(409, 'This request has changed. Refresh and check its status.');
type Row = typeof links.$inferSelect;

connectionApi.use([chartPath, inbox], (_req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  next();
});

function status(row: Row, chart: Pick<typeof charts.$inferSelect, 'version' | 'archivedAt'>, active = true): ConnectionState {
  if (!active || chart.archivedAt) return 'unavailable';
  if (row.status === 'connected') return 'connected';
  if (row.expiresAt.getTime() <= Date.now()) return 'expired';
  return row.chartVersion === chart.version ? row.status : 'unavailable';
}

async function audit(tx: Db, req: Request, id: string, actorRole: 'patient' | 'chart_editor', action: string) {
  await tx.insert(auditLogs).values({
    actorUid: req.user!.uid, actorRole, action: 'connection.' + action,
    resourceType: 'patient_connection', resourceId: id,
  });
}

async function chartForEditor(req: Request, tx: Db) {
  const { workspace } = await recordAccess(req, true, tx);
  if (workspace.kind !== 'organization') throw unavailable();
  const [chart] = await tx.select().from(charts).where(and(
    eq(charts.workspaceId, workspace.id), eq(charts.id, String(req.params.pid)),
  )).for('update');
  if (!chart) throw unavailable();
  return chart;
}

connectionApi.get(chartPath, route(async (req, res) => {
  const result = await db.transaction(async tx => {
    const chart = await chartForEditor(req, tx);
    const [row] = await tx.select().from(links).where(eq(links.patientId, chart.id));
    return row ? { id: row.id, email: row.email, status: status(row, chart), expiresAt: row.expiresAt } : null;
  });
  res.json(result);
}));

const editorAction = z.discriminatedUnion('action', [
  z.object({ action: z.literal('invite'), email: z.string().trim().toLowerCase().pipe(z.email().max(254)), version: z.int().positive() }).strict(),
  z.object({ action: z.literal('approve'), id: z.uuid(), identityChecked: z.literal(true) }).strict(),
  z.object({ action: z.literal('cancel'), id: z.uuid() }).strict(),
]);

connectionApi.post(chartPath, route(async (req, res) => {
  const input = editorAction.parse(req.body);
  await db.transaction(async tx => {
    const chart = await chartForEditor(req, tx);
    if (input.action === 'invite') {
      if (chart.archivedAt || chart.version !== input.version) throw changed();
      if (input.email === req.user!.email?.toLowerCase()) throw new HttpError(400, 'Use a separate patient account.');
      const id = randomUUID();
      const [created] = await tx.insert(links).values({
        id, workspaceId: chart.workspaceId, patientId: chart.id, chartVersion: chart.version,
        email: input.email, status: 'invited', invitedBy: req.user!.uid,
        expiresAt: new Date(Date.now() + 7 * 86400000),
      }).onConflictDoNothing().returning({ id: links.id });
      if (!created) throw new HttpError(409, 'A request already exists. Check the chart and email with registration.');
      await audit(tx, req, id, 'chart_editor', 'invite');
      return;
    }
    const [row] = await tx.select().from(links).where(and(
      eq(links.patientId, chart.id), eq(links.id, input.id),
    )).for('update');
    if (!row) throw unavailable();
    if (input.action === 'cancel') {
      await tx.delete(links).where(eq(links.id, row.id));
    } else {
      if (status(row, chart) !== 'confirmed' || !row.patientUid || row.patientUid === req.user!.uid) throw changed();
      await tx.update(links).set({ status: 'connected' }).where(eq(links.id, row.id));
    }
    await audit(tx, req, row.id, 'chart_editor', input.action);
  });
  res.json({ ok: true });
}));

// Only unclaimed invitations use email. Once answered, follow the verified account
// even if its address changes. Never project a chart or staff identity into Personal.
function personalRows(req: Request, tx: Db, id?: string) {
  const { uid, email } = req.user!;
  return tx.select({
    row: links,
    chart: { version: charts.version, archivedAt: charts.archivedAt },
    clinic: { name: workspaces.name, status: workspaces.status, details: workspaces.details },
  }).from(links)
    .innerJoin(charts, eq(links.patientId, charts.id))
    .innerJoin(workspaces, eq(links.workspaceId, workspaces.id))
    .where(and(id ? eq(links.id, id) : undefined, or(
      eq(links.patientUid, uid),
      and(isNull(links.patientUid), ne(links.invitedBy, uid), eq(links.email, email?.toLowerCase() ?? '')),
    )));
}

connectionApi.get(inbox, route(async (req, res) => {
  const rows = await personalRows(req, db);
  res.json(rows.map(({ row, chart, clinic }) => ({
    id: row.id, clinic: clinic.name, location: [clinic.details.locality, clinic.details.country].filter(Boolean).join(', '),
    status: status(row, chart, clinic.status === 'active'), expiresAt: row.expiresAt,
  })));
}));

const reply = z.object({ action: z.enum(['confirm', 'review', 'withdraw']) }).strict();
connectionApi.post(inbox + '/:id', route(async (req, res) => {
  const { action } = reply.parse(req.body);
  const id = z.uuid().parse(req.params.id);
  await db.transaction(async tx => {
    // Lock in the same order as the clinic actions and recheck ownership after waiting.
    const [match] = await personalRows(req, tx, id).for('share', { of: workspaces });
    if (!match) throw unavailable();
    await tx.select({ id: charts.id }).from(charts).where(eq(charts.id, match.row.patientId)).for('update');
    const [current] = await personalRows(req, tx, id).for('update', { of: links });
    if (!current) throw unavailable();
    if (action === 'withdraw') {
      await tx.delete(links).where(eq(links.id, id));
    } else {
      const { row, chart, clinic } = current;
      if (status(row, chart, clinic.status === 'active') !== 'invited') throw changed();
      await tx.update(links).set({
        patientUid: req.user!.uid, status: action === 'confirm' ? 'confirmed' : 'review',
      }).where(eq(links.id, id));
    }
    await audit(tx, req, id, 'patient', action);
  }).catch(error => {
    // One account cannot claim two charts at the same clinic via different addresses.
    if (error.cause?.constraint === 'connection_subject') throw changed();
    throw error;
  });
  res.json({ ok: true });
}));
