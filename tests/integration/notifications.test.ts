import { sql } from "drizzle-orm";
import { afterEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { GET as cronOutbox } from "@/app/api/cron/outbox/route";
import { completeWithToken } from "@/modules/identity/service";
import { enqueueEmail, processOutbox } from "@/modules/notifications/service";
import type { MailMessage, MailTransport } from "@/modules/notifications/transport";
import { FakeClock, makeUser } from "../fixtures/identity";

class FakeTransport implements MailTransport {
  sent: MailMessage[] = [];
  failTimes = 0;
  async send(m: MailMessage) {
    if (this.failTimes > 0) { this.failTimes--; throw new Error("SMTP bağlantısı kurulamadı"); }
    this.sent.push(m);
  }
}
const row = async () => (await db().execute(sql`select status, attempts, last_error, payload from email_outbox`)).rows[0] as { status: string; attempts: number; last_error: string | null; payload: unknown };

describe("e-posta kuyruğu", () => {
  it("gönderir, durumu 'sent' yapar; bağlantıdaki jeton çalışır ve YALNIZCA BİR KEZ", async () => {
    const u = await makeUser("ayse@example.edu.tr");
    const t = new FakeTransport();
    await enqueueEmail({ to: u.email, template: "password_reset", payload: { userId: u.id } });
    expect(await processOutbox({ transport: t })).toEqual({ sent: 1, retried: 0, failed: 0 });
    expect((await row()).status).toBe("sent");

    const link = t.sent[0]!.text.match(/http:\/\/localhost:3000\/sifre-sifirla\/([A-Za-z0-9_-]{43})/);
    expect(link).not.toBeNull();
    await completeWithToken("password_reset", link![1], "Yeni-Parola-12345");
    await expect(completeWithToken("password_reset", link![1], "Baska-Parola-12345")).rejects.toThrow();
  });

  it("ham jeton kuyruk tablosunda ve denetim kaydında asla bulunmaz", async () => {
    const u = await makeUser("ayse@example.edu.tr");
    const t = new FakeTransport();
    await enqueueEmail({ to: u.email, template: "activation", payload: { userId: u.id } });
    await processOutbox({ transport: t });
    const token = t.sent[0]!.text.match(/aktivasyon\/([A-Za-z0-9_-]{43})/)![1]!;
    const dump = JSON.stringify((await db().execute(sql`select * from email_outbox`)).rows) + JSON.stringify((await db().execute(sql`select * from audit_log`)).rows);
    expect(dump).not.toContain(token);
  });

  it("kabul 04 (altyapı): gönderim hatasında kayıt korunur, bekleme sonrası yeniden denenir ve gider", async () => {
    const u = await makeUser("ayse@example.edu.tr");
    const clock = new FakeClock();
    const t = new FakeTransport();
    t.failTimes = 1;
    await enqueueEmail({ to: u.email, template: "password_reset", payload: { userId: u.id } }, clock);

    expect(await processOutbox({ transport: t, clock })).toEqual({ sent: 0, retried: 1, failed: 0 });
    expect(await row()).toMatchObject({ status: "pending", attempts: 1, last_error: "SMTP bağlantısı kurulamadı" });

    expect(await processOutbox({ transport: t, clock })).toEqual({ sent: 0, retried: 0, failed: 0 }); // bekleme süresi dolmadı
    clock.advance(3 * 60_000);
    expect(await processOutbox({ transport: t, clock })).toEqual({ sent: 1, retried: 0, failed: 0 });
    expect((await row()).status).toBe("sent");
  });

  it("5 başarısız denemeden sonra 'failed' olur ve bir daha denenmez", async () => {
    const u = await makeUser("ayse@example.edu.tr");
    const clock = new FakeClock();
    const t = new FakeTransport();
    t.failTimes = 99;
    await enqueueEmail({ to: u.email, template: "password_reset", payload: { userId: u.id } }, clock);
    for (let i = 0; i < 5; i++) { await processOutbox({ transport: t, clock }); clock.advance(60 * 60_000); }
    expect(await row()).toMatchObject({ status: "failed", attempts: 5 });
    expect(await processOutbox({ transport: t, clock })).toEqual({ sent: 0, retried: 0, failed: 0 });
  });

  it("aynı e-posta paralel iki işçiyle bile yalnızca bir kez gönderilir", async () => {
    const u = await makeUser("ayse@example.edu.tr");
    const t = new FakeTransport();
    await enqueueEmail({ to: u.email, template: "password_reset", payload: { userId: u.id } });
    await Promise.all([processOutbox({ transport: t }), processOutbox({ transport: t }), processOutbox({ transport: t })]);
    expect(t.sent).toHaveLength(1);
  });

  it("bilinmeyen şablon veya geçersiz alıcı kalıcı hata olur (yeniden denenmez)", async () => {
    const t = new FakeTransport();
    await enqueueEmail({ to: "x@example.edu.tr", template: "yok-boyle-sablon", payload: {} });
    expect(await processOutbox({ transport: t })).toEqual({ sent: 0, retried: 0, failed: 1 });
    expect(t.sent).toHaveLength(0);
  });
});

describe("zamanlayıcı ucu /api/cron/outbox", () => {
  const call = (auth?: string) => cronOutbox(new Request("http://localhost/api/cron/outbox", { headers: auth ? { authorization: auth } : {} }));
  afterEach(() => { delete process.env.CRON_SECRET; });

  it("CRON_SECRET tanımlı değilse kapalıdır; yanlış/eksik anahtar 401", async () => {
    expect((await call("Bearer ")).status).toBe(401);
    process.env.CRON_SECRET = "gizli-zamanlayici-anahtari";
    expect((await call()).status).toBe(401);
    expect((await call("Bearer yanlis-anahtar-degeri-xx")).status).toBe(401);
  });

  it("doğru anahtarla çalışır", async () => {
    process.env.CRON_SECRET = "gizli-zamanlayici-anahtari";
    const res = await call("Bearer gizli-zamanlayici-anahtari");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ sent: 0, retried: 0, failed: 0 });
  });
});
