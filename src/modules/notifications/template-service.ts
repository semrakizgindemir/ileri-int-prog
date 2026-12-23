import "server-only";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { forbidden, notFound, validationError } from "@/lib/errors";
import { recordAudit } from "../audit/service";
import { can, type Actor } from "../identity/authorization";
import { emailTemplates } from "./schema";
import { TEMPLATES } from "./templates";

const schema = z.object({
  subject: z.string().trim().min(3, "Konu en az 3 karakter olmalı.").max(150),
  body: z.string().trim().min(10, "Metin en az 10 karakter olmalı.").max(4000),
}).strict();

function assertKey(key: string) {
  if (!Object.prototype.hasOwnProperty.call(TEMPLATES, key)) throw notFound();
  return TEMPLATES[key]!;
}

export async function listTemplates(actor: Actor) {
  if (!can(actor, "user.manage")) throw forbidden();
  const custom = new Map((await db().select().from(emailTemplates)).map((r) => [r.key, r]));
  return Object.entries(TEMPLATES).map(([key, d]) => ({
    key, label: d.label, vars: d.vars, required: d.required,
    subject: custom.get(key)?.subject ?? d.subject,
    body: custom.get(key)?.body ?? d.body,
    customized: custom.has(key),
  }));
}

export async function saveTemplate(actor: Actor, key: string, input: unknown) {
  if (!can(actor, "user.manage")) throw forbidden();
  const def = assertKey(key);
  const p = schema.safeParse(input);
  if (!p.success) throw validationError(p.error.issues[0]!.message);
  const missing = def.required.filter((v) => !p.data.body.includes(`{{${v}}}`));
  if (missing.length) throw validationError(`Metinde ${missing.map((v) => `{{${v}}}`).join(", ")} bulunmalı.`);
  await db().transaction(async (tx) => {
    await tx.insert(emailTemplates).values({ key, ...p.data, updatedBy: actor.userId })
      .onConflictDoUpdate({ target: emailTemplates.key, set: { ...p.data, updatedBy: actor.userId, updatedAt: new Date() } });
    await recordAudit({ actorUserId: actor.userId, action: "email_template.update", resourceType: "email_template", metadata: { key } }, tx);
  });
}

export async function resetTemplate(actor: Actor, key: string) {
  if (!can(actor, "user.manage")) throw forbidden();
  assertKey(key);
  await db().delete(emailTemplates).where(eq(emailTemplates.key, key));
  await recordAudit({ actorUserId: actor.userId, action: "email_template.reset", resourceType: "email_template", metadata: { key } });
}
