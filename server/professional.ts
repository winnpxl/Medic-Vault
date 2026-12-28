import { Router } from 'express';
import { and, asc, eq, gt, isNull } from 'drizzle-orm';
import { z } from 'zod';
import type { CredentialStatus, ProfessionalProfile } from '../shared/professional';
import { db } from './db/client';
import { clinicalAssignments, memberships, professionalCredentials, workspacePatients, workspaces } from './db/schema';
import { route } from './recordAccess';

const scope = z.object({
  workspaceId: z.string().trim().min(1).max(160),
  patientId: z.string().trim().min(1).max(160),
}).strict();

function credentialStatus(row: typeof professionalCredentials.$inferSelect | undefined, now: Date): CredentialStatus {
  if (!row) return 'missing';
  if (row.status === 'suspended' || row.status === 'rejected') return row.status;
  if (row.status !== 'verified' || !row.expiresAt) return 'pending';
  return row.expiresAt > now ? 'verified' : 'expired';
}

// One snapshot for both the account overview and the exact chart check. Neither
// response is a grant. Chart and document endpoints still require recordAccess.
async function evaluate(uid: string, target?: z.infer<typeof scope>): Promise<ProfessionalProfile> {
  return db.transaction(async tx => {
    const now = new Date();
    const [row] = await tx.select().from(professionalCredentials).where(eq(professionalCredentials.uid, uid));
    const credential = credentialStatus(row, now);
    const assignedPractices = tx.selectDistinct({ workspaceId: clinicalAssignments.workspaceId })
      .from(clinicalAssignments)
      .innerJoin(workspacePatients, and(
        eq(clinicalAssignments.patientId, workspacePatients.id),
        eq(clinicalAssignments.workspaceId, workspacePatients.workspaceId),
      ))
      .where(and(
        eq(clinicalAssignments.uid, uid),
        isNull(workspacePatients.archivedAt),
        isNull(clinicalAssignments.revokedAt),
        gt(clinicalAssignments.expiresAt, now),
        target && eq(clinicalAssignments.patientId, target.patientId),
      )).as('assigned');

    const practices = await tx.select({
      id: workspaces.id, name: workspaces.name, status: workspaces.status,
      membership: memberships.practiceStatus, assignment: assignedPractices.workspaceId,
    }).from(memberships)
      .innerJoin(workspaces, eq(workspaces.id, memberships.workspaceId))
      .leftJoin(assignedPractices, eq(assignedPractices.workspaceId, workspaces.id))
      .where(and(eq(memberships.uid, uid), eq(workspaces.kind, 'organization'),
        target && eq(workspaces.id, target.workspaceId)))
      .orderBy(asc(workspaces.name), asc(workspaces.id));

    return {
      credential, expiresAt: row?.expiresAt?.toISOString() ?? null, checkedAt: now.toISOString(),
      practices: practices.map(p => {
        const institutionActive = p.status === 'active';
        const membership = p.membership === 'active' || p.membership === 'suspended' ? p.membership : 'none';
        const assigned = p.assignment !== null;
        return {
          id: p.id, name: p.name, institutionActive, membership, assigned,
          eligible: credential === 'verified' && institutionActive && membership === 'active' && assigned,
        };
      }),
    };
  }, { isolationLevel: 'repeatable read', accessMode: 'read only' });
}

export const professionalApi = Router();
professionalApi.use((_req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  next();
});
professionalApi.get('/', route(async (req, res) => {
  res.json(await evaluate(req.user!.uid));
}));
professionalApi.post('/check', route(async (req, res) => {
  const profile = await evaluate(req.user!.uid, scope.parse(req.body));
  // Unknown chart, other practice and unassigned chart look identical.
  res.json({ eligible: profile.practices[0]?.eligible === true });
}));
