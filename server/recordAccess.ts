import type { Request, Response, NextFunction } from 'express';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from './db/client';
import { workspaces, memberships } from './db/schema';
import { HttpError } from './errors';

export const route = (fn: (req: Request, res: Response) => Promise<void>) => (req: Request, res: Response, next: NextFunction) => { fn(req, res).catch(next); };
export async function recordAccess(req: Request, write = false, connection = db) {
  const wid = z.string().min(1).parse(req.params.wid);
  const access = connection.select({ workspace: workspaces, role: memberships.role, recordAccess: memberships.recordAccess }).from(workspaces)
    .innerJoin(memberships, and(eq(memberships.workspaceId, workspaces.id), eq(memberships.uid, req.user!.uid)))
    .where(eq(workspaces.id, wid));
  // Hold the workspace status and grant steady until a transactional write commits.
  const [row] = await (write && connection !== db ? access.for('share') : access);
  if (!row) throw new HttpError(404, 'Workspace not found');
  if (row.workspace.status !== 'active') throw new HttpError(403, 'Organization review is pending. Use your personal workspace while you wait.');
  // Clinical access is an explicit institution-wide owner grant, never a global role.
  if (row.workspace.kind === 'organization' && !(write ? row.recordAccess === 'edit' : ['view','edit'].includes(row.recordAccess))) throw new HttpError(403, 'An organization owner must explicitly grant record access.');
  if (row.workspace.kind === 'personal' && write && row.role !== 'owner') throw new HttpError(403, 'You cannot change records in this workspace.');
  return row;
}
