import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db, closeDatabase, runMigrations } from './db/client';
import { workspaces, verificationReviews } from './db/schema';
// Restricted operator command; never exposed as self-service organization approval.
const [wid, reviewerUid, outcome, reason] = process.argv.slice(2);
const input = z.object({wid:z.string().uuid(),reviewerUid:z.string().min(1),outcome:z.enum(['active','needs_information','rejected','suspended']),reason:z.string().min(10)}).parse({wid,reviewerUid,outcome,reason});
const allowed = (process.env.PLATFORM_REVIEWER_UIDS || '').split(',').filter(Boolean);
if (!allowed.includes(input.reviewerUid)) throw new Error('Reviewer must be explicitly configured in PLATFORM_REVIEWER_UIDS.');
try {
  await runMigrations();
  await db.transaction(async tx=>{
    const [ws] = await tx.select().from(workspaces).where(eq(workspaces.id,input.wid)).for('update');
    if (!ws || ws.kind !== 'organization') throw new Error('Organization not found.');
    await tx.insert(verificationReviews).values({id:randomUUID(),workspaceId:input.wid,reviewerUid:input.reviewerUid,outcome:input.outcome,reason:input.reason});
    await tx.update(workspaces).set({status:input.outcome}).where(eq(workspaces.id,input.wid));
  });
  console.log('Review decision persisted. No outcome email has been sent.');
} finally { await closeDatabase(); }
