import { professionalApi } from './professional';
import { config } from './config';
import { connectionApi } from './connections';
import { documentApi } from './documents';
import { recordAccess, route } from './recordAccess';
import { Router, type Request } from 'express';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { randomUUID, randomBytes, createHash } from 'node:crypto';
import { z } from 'zod';
import { db, dbDriver } from './db/client';
import { workspaces, memberships, workspacePatients, invitations, verificationReviews } from './db/schema';
import { HttpError } from './errors';
import { logAuditEvent } from './repositories/audit-repository';

export const workspaceApi = Router();
workspaceApi.use((req, _res, next) => {
  if (!req.user?.emailVerified) { next(new HttpError(403, 'Verify your email before opening a workspace.')); return; }
  next();
});
// S2 is restricted to isolated synthetic data while reviewer policies are pending.
const identityDemo = !config.isProduction && dbDriver === 'pglite'
    && config.firebaseProjectId === 'demo-medic-vault' && process.env.FIREBASE_AUTH_EMULATOR_HOST === '127.0.0.1:9099';
if (config.isTest || identityDemo) {
  workspaceApi.use(connectionApi);
  workspaceApi.use('/me/professional', professionalApi);
}
workspaceApi.use(documentApi);
async function audit(req: Request, action: string, id: string) {
  await logAuditEvent({ actorUid: req.user!.uid, actorEmail: req.user!.email, actorRole: 'workspace_owner', action, resourceType: 'workspace', resourceId: id });
}
workspaceApi.get('/workspaces', route(async (req, res) => {
  const uid = req.user!.uid;
  // Deterministic personal identity plus unique key makes simultaneous provisioning safe.
  const id = `personal:${uid}`;
  await db.transaction(async tx => {
    await tx.insert(workspaces).values({ id, name: 'Personal workspace', kind: 'personal', ownerUid: uid, personalKey: uid }).onConflictDoNothing();
    await tx.insert(memberships).values({ id, workspaceId: id, uid, role: 'owner' }).onConflictDoNothing();
  });
  const rows = await db.select({ workspace: workspaces, role: memberships.role, recordAccess: memberships.recordAccess }).from(workspaces)
    .innerJoin(memberships, and(eq(memberships.workspaceId, workspaces.id), eq(memberships.uid, uid)));
  res.json(rows.map(r => ({ ...r.workspace, role: r.role, recordAccess: r.recordAccess, identityDemo: identityDemo || undefined })));
}));
const organizationInput = z.object({ name: z.string().trim().min(2).max(160), institutionType: z.enum(['Hospital', 'Clinic', 'Other health institution']), country: z.string().trim().min(2).max(100), locality: z.string().trim().min(1).max(100), contactEmail: z.email(), authority: z.string().trim().min(10).max(1000) }).strict();
workspaceApi.post('/workspaces/organizations', route(async (req, res) => {
  const input = organizationInput.parse(req.body);
  const uid = req.user!.uid;
  const id = randomUUID();
  const result = await db.transaction(async tx => {
    const [workspace] = await tx.insert(workspaces).values({ id, name: input.name, kind: 'organization', ownerUid: uid, status: 'pending', details: input }).returning();
    await tx.insert(memberships).values({ id: randomUUID(), workspaceId: id, uid, role: 'owner' });
    return workspace;
  });
  await audit(req, 'organization.submitted', id);
  res.status(201).json({ ...result, role: 'owner' });
}));
workspaceApi.use('/workspaces/:wid/patients', (_req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  next();
});
workspaceApi.get('/workspaces/:wid/patients/:pid', route(async (req, res) => {
  const { workspace, recordAccess: grant, role } = await recordAccess(req);
  const [patient] = await db.select().from(workspacePatients).where(and(
    eq(workspacePatients.workspaceId, workspace.id), eq(workspacePatients.id, String(req.params.pid)),
  ));
  if (!patient) throw new HttpError(404, 'Record unavailable.');
  res.json({ ...patient, canEdit: workspace.kind === 'personal' ? role === 'owner' : grant === 'edit' });
}));
workspaceApi.get('/workspaces/:wid/patients', route(async (req, res) => {
  const { workspace: ws } = await recordAccess(req);
  const archived = req.query.archived === 'true';
  const rows = await db.select().from(workspacePatients).where(and(eq(workspacePatients.workspaceId, ws.id), ...(archived ? [] : [isNull(workspacePatients.archivedAt)])));
  res.json(rows);
}));
const patientInput = z.object({ name: z.string().trim().min(1).max(160), age: z.number().int().min(0).max(150), status: z.enum(['Personal record','Active','Discharged']), department: z.string().trim().max(100) }).strict();
workspaceApi.post('/workspaces/:wid/patients', route(async (req, res) => {
  const { workspace: ws } = await recordAccess(req, true);
  // MVP is explicitly self-record only, no dependant/third-party representation.
  const input = patientInput.parse(req.body);
  if (ws.kind === 'personal' && (input.status !== 'Personal record' || input.department !== '')) throw new HttpError(400, 'Personal records cannot have an institution department or admission status.');
  const result = await db.transaction(async tx => {
    const existing = await tx.select().from(workspacePatients).where(eq(workspacePatients.workspaceId, ws.id));
    if (ws.kind === 'personal' && existing.length) throw new HttpError(409, 'Your personal record already exists. Open or restore it instead.');
    const [patient] = await tx.insert(workspacePatients).values({ ...input, personalKey: ws.kind === 'personal' ? ws.id : null, id: randomUUID(), workspaceId: ws.id, lastUpdated: new Date().toISOString() }).returning();
    return patient;
  });
  await audit(req, 'patient.created', ws.id);
  res.status(201).json(result);
}));
workspaceApi.patch('/workspaces/:wid/patients/:pid', route(async (req, res) => {
  const { workspace: ws } = await recordAccess(req, true);
  const input = patientInput.extend({ version: z.number().int().positive() }).parse(req.body);
  if (ws.kind === 'personal' && (input.status !== 'Personal record' || input.department !== '')) throw new HttpError(400, 'Personal records cannot have an institution department or admission status.');
  const [patient] = await db.update(workspacePatients).set({ name: input.name, age: input.age, status: input.status, department: input.department, version: input.version + 1, lastUpdated: new Date().toISOString() })
    .where(and(eq(workspacePatients.id, String(req.params.pid)), eq(workspacePatients.workspaceId, ws.id), eq(workspacePatients.version, input.version), isNull(workspacePatients.archivedAt))).returning();
  if (!patient) throw new HttpError(409, 'Record changed or is unavailable. Reload before editing again.');
  await audit(req, 'patient.updated', ws.id);
  res.json(patient);
}));
workspaceApi.post('/workspaces/:wid/patients/:pid/archive', route(async (req, res) => {
  const { workspace: ws } = await recordAccess(req, true);
  const input = z.object({ archived: z.boolean(), version: z.number().int().positive() }).strict().parse(req.body);
  const [patient] = await db.update(workspacePatients).set({ archivedAt: input.archived ? new Date() : null, version: input.version + 1, lastUpdated: new Date().toISOString() })
    .where(and(eq(workspacePatients.id, String(req.params.pid)), eq(workspacePatients.workspaceId, ws.id), eq(workspacePatients.version, input.version))).returning();
  if (!patient) throw new HttpError(409, 'Record changed or is unavailable. Reload and try again.');
  await audit(req, input.archived ? 'patient.archived' : 'patient.restored', ws.id);
  res.json(patient);
}));

const hash = (token: string) => createHash('sha256').update(token).digest('hex');
async function organizationAccess(req: Request, admin = false) {
  const [row] = await db.select({ workspace: workspaces, role: memberships.role, recordAccess: memberships.recordAccess }).from(workspaces)
    .innerJoin(memberships, and(eq(memberships.workspaceId, workspaces.id), eq(memberships.uid, req.user!.uid)))
    .where(eq(workspaces.id, String(req.params.wid)));
  if (!row || row.workspace.kind !== 'organization') throw new HttpError(404, 'Organization not found');
  if (admin && !['owner','admin'].includes(row.role)) throw new HttpError(403, 'Organization administrator access required.');
  return row;
}
workspaceApi.get('/workspaces/:wid/organization', route(async (req,res) => {
  const row = await organizationAccess(req);
  const reviews = await db.select().from(verificationReviews).where(eq(verificationReviews.workspaceId,row.workspace.id));
  res.json({...row.workspace, role:row.role, reviews});
}));
workspaceApi.patch('/workspaces/:wid/organization', route(async (req,res) => {
  const row = await organizationAccess(req,true);
  if (row.role !== 'owner') throw new HttpError(403,'Only the owner can resubmit institution details.');
  const input = organizationInput.parse(req.body);
  if (row.workspace.status === 'suspended') throw new HttpError(403,'Contact support about this suspension before resubmitting.');
  const [updated] = await db.update(workspaces).set({name:input.name,details:input,status:'pending'}).where(eq(workspaces.id,row.workspace.id)).returning();
  await audit(req,'organization.resubmitted',row.workspace.id);
  res.json(updated);
}));
workspaceApi.get('/workspaces/:wid/members', route(async (req,res) => {
  const row = await organizationAccess(req,true);
  res.json(await db.select({id:memberships.id,uid:memberships.uid,role:memberships.role,recordAccess:memberships.recordAccess}).from(memberships).where(eq(memberships.workspaceId,row.workspace.id)));
}));
workspaceApi.get('/workspaces/:wid/invitations', route(async (req,res) => {
  const row = await organizationAccess(req,true);
  const rows = await db.select({id:invitations.id,email:invitations.email,role:invitations.role,status:invitations.status,expiresAt:invitations.expiresAt}).from(invitations).where(eq(invitations.workspaceId,row.workspace.id));
  res.json(rows.map(r=>({...r,status:r.status==='pending' && r.expiresAt < new Date() ? 'expired' : r.status})));
}));
workspaceApi.post('/workspaces/:wid/invitations', route(async (req,res) => {
  const row = await organizationAccess(req,true);
  if (row.workspace.status !== 'active') throw new HttpError(403,'Organization must be approved before inviting members.');
  const input = z.object({email:z.email(),role:z.enum(['staff','admin'])}).strict().parse(req.body);
  if (input.role === 'admin' && row.role !== 'owner') throw new HttpError(403,'Only the owner can invite administrators.');
  const email = input.email.toLowerCase().trim();
  const token = randomBytes(32).toString('hex'); const id = randomUUID();
  await db.transaction(async tx => {
    await tx.update(invitations).set({status:'revoked'}).where(and(eq(invitations.workspaceId,row.workspace.id),eq(invitations.email,email),eq(invitations.status,'pending')));
    await tx.insert(invitations).values({id,workspaceId:row.workspace.id,email,role:input.role,tokenHash:hash(token),invitedBy:req.user!.uid,expiresAt:new Date(Date.now()+7*86400000)});
  });
  await audit(req,'invitation.created',row.workspace.id);
  res.status(201).json({id,token,message:'Invitation created. Share this link with the named recipient. No email has been sent.'});
}));
workspaceApi.post('/workspaces/:wid/invitations/:iid/revoke',route(async(req,res)=>{
  const row = await organizationAccess(req,true);
  const [invite] = await db.update(invitations).set({status:'revoked'}).where(and(eq(invitations.id,String(req.params.iid)),eq(invitations.workspaceId,row.workspace.id),eq(invitations.status,'pending'))).returning();
  if (!invite) throw new HttpError(409,'Invitation is no longer pending.');
  res.json({status:'revoked'});
}));
workspaceApi.get('/invitations/:token',route(async(req,res)=>{
  const [invite] = await db.select().from(invitations).where(eq(invitations.tokenHash,hash(String(req.params.token))));
  if (!invite) throw new HttpError(404,'Invitation link is invalid. Ask your administrator for a replacement.');
  if (invite.email !== req.user!.email?.toLowerCase()) throw new HttpError(403,'Sign in with the email address this invitation was sent to.');
  const [organization] = await db.select().from(workspaces).where(eq(workspaces.id,invite.workspaceId));
  res.json({organizationName:organization.name,workspaceId:organization.id,role:invite.role,status:invite.status==='pending' && invite.expiresAt < new Date() ? 'expired' : invite.status,expiresAt:invite.expiresAt});
}));
workspaceApi.post('/invitations/:token',route(async(req,res)=>{
  const {action} = z.object({action:z.enum(['accept','decline'])}).strict().parse(req.body);
  const result = await db.transaction(async tx=>{
    const [invite] = await tx.select().from(invitations).where(eq(invitations.tokenHash,hash(String(req.params.token)))).for('update');
    if (!invite || invite.email !== req.user!.email?.toLowerCase()) throw new HttpError(404,'Invitation unavailable for this account.');
    if (invite.status === 'accepted' && action === 'accept') return {workspaceId:invite.workspaceId,status:'accepted'};
    if (invite.status !== 'pending' || invite.expiresAt < new Date()) throw new HttpError(409,'Invitation expired or no longer pending. Ask for a replacement.');
    const [ws] = await tx.select().from(workspaces).where(eq(workspaces.id,invite.workspaceId));
    if (ws.status !== 'active') throw new HttpError(403,'Organization is not active.');
    if (action === 'accept') await tx.insert(memberships).values({id:randomUUID(),workspaceId:ws.id,uid:req.user!.uid,role:invite.role}).onConflictDoNothing();
    await tx.update(invitations).set({status:action==='accept'?'accepted':'declined'}).where(eq(invitations.id,invite.id));
    return {workspaceId:ws.id,status:action==='accept'?'accepted':'declined'};
  });
  res.json(result);
}));

workspaceApi.patch('/workspaces/:wid/members/:mid',route(async(req,res)=>{
  const row=await organizationAccess(req,true);
  if(row.role!=='owner') throw new HttpError(403,'Only the accountable owner can change roles or clinical access.');
  if(row.workspace.status!=='active') throw new HttpError(403,'Organization must be active.');
  const input=z.object({role:z.enum(['admin','staff']).optional(),recordAccess:z.enum(['none','view','edit']).optional()}).strict().refine(v=>Object.keys(v).length>0).parse(req.body);
  const [member]=await db.select().from(memberships).where(and(eq(memberships.id,String(req.params.mid)),eq(memberships.workspaceId,row.workspace.id)));
  if(!member) throw new HttpError(404,'Member not found.');
  if(member.role==='owner' && input.role) throw new HttpError(409,'Owner role cannot be changed here.');
  await db.update(memberships).set(input).where(eq(memberships.id,member.id));
  await audit(req,'membership.permissions_changed',row.workspace.id);
  res.json({status:'saved'});
}));
workspaceApi.get('/workspaces/:wid/activity',route(async(req,res)=>{
  const [membership]=await db.select().from(memberships).where(and(eq(memberships.workspaceId,String(req.params.wid)),eq(memberships.uid,req.user!.uid)));
  if(!membership || !['owner','admin'].includes(membership.role)) throw new HttpError(403,'Administrator access required.');
  const {auditLogs}=await import('./db/schema');
  const rows=await db.select({id:auditLogs.id,action:auditLogs.action,actor:auditLogs.actorUid,createdAt:auditLogs.createdAt}).from(auditLogs).where(eq(auditLogs.resourceId,String(req.params.wid))).orderBy(desc(auditLogs.id)).limit(100);
  res.json(rows);
}));
