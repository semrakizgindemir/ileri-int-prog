import nodemailer from "nodemailer";
import { env } from "@/lib/env";

export type MailMessage = { to: string; subject: string; text: string };
export interface MailTransport { send(msg: MailMessage): Promise<void> }

let cached: MailTransport | undefined;

/** SMTP taşıyıcısı (geliştirmede Mailpit, canlıda e-posta sağlayıcısı). Testlerde sahte taşıyıcı verilir. */
export function smtpTransport(): MailTransport {
  if (cached) return cached;
  const e = env();
  const t = nodemailer.createTransport({
    host: e.SMTP_HOST, port: e.SMTP_PORT, secure: e.SMTP_PORT === 465,
    auth: e.SMTP_USER ? { user: e.SMTP_USER, pass: e.SMTP_PASS } : undefined,
  });
  cached = { send: async (m) => { await t.sendMail({ from: e.SMTP_FROM, to: m.to, subject: m.subject, text: m.text }); } };
  return cached;
}
