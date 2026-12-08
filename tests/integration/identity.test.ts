import { sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import {
  assignMember, assignMemberByEmail, changePassword, completeWithToken, createUser, createUserByAdmin, issueToken, listEventMembers, listUsers, loadActor, login, logout,
  registerStudent, removeMember, requestPasswordReset, setUserActive, updateProfile,
} from "@/modules/identity/service";
import { validateSession } from "@/modules/identity/session";
import { can } from "@/modules/identity/authorization";
import { eventMemberships } from "@/modules/identity/schema";
import { actorOf, FakeClock, grant, makeEvent, makeUser, PASSWORD } from "../fixtures/identity";

const ctx = { ip: "10.0.0.1", userAgent: "vitest" };
const code = async (p: Promise<unknown>) => (await p.then(() => null, (e: unknown) => e)) as AppError | null;

describe("giriş ve oturum", () => {
  it("doğru parolayla oturum açar, yanlış parolada genel hata verir", async () => {
    await makeUser("ayse@example.edu.tr");
    const s = await login({ email: "AYSE@example.edu.tr ", password: PASSWORD }, ctx); // e-posta normalize edilir
    expect((await validateSession(s.token))?.userId).toBe(s.userId);
    const err = await code(login({ email: "ayse@example.edu.tr", password: "yanlis-parola-1" }, ctx));
    expect(err?.code).toBe("unauthenticated");
  });

  it("var olmayan hesap ile yanlış parola AYNI mesajı verir (hesap sızıntısı yok)", async () => {
    await makeUser("ayse@example.edu.tr");
    const a = await code(login({ email: "ayse@example.edu.tr", password: "yanlis-parola-1" }, ctx));
    const b = await code(login({ email: "yok@example.edu.tr", password: "yanlis-parola-1" }, ctx));
    expect(a?.message).toBe(b?.message);
  });

  it("parolası belirlenmemiş (aktive edilmemiş) hesapla giriş yapılamaz", async () => {
    await createUser({ email: "yeni@example.edu.tr", fullName: "Yeni" });
    expect((await code(login({ email: "yeni@example.edu.tr", password: "herhangi-bir-parola" }, ctx)))?.code).toBe("unauthenticated");
  });

  it("hız sınırı: 8 başarısız denemeden sonra doğru parola bile reddedilir", async () => {
    await makeUser("ayse@example.edu.tr");
    const clock = new FakeClock();
    for (let i = 0; i < 8; i++) await code(login({ email: "ayse@example.edu.tr", password: `yanlis-parola-${i}` }, ctx, clock));
    expect((await code(login({ email: "ayse@example.edu.tr", password: PASSWORD }, ctx, clock)))?.code).toBe("rate_limited");
    clock.advance(16 * 60_000); // pencere geçince serbest
    expect(await login({ email: "ayse@example.edu.tr", password: PASSWORD }, ctx, clock)).toBeTruthy();
  });

  it("hız sınırı paralel isteklerle aşılamaz", async () => {
    await makeUser("ayse@example.edu.tr");
    const results = await Promise.all(Array.from({ length: 30 }, (_, i) => code(login({ email: "ayse@example.edu.tr", password: `yanlis-${i}-parola` }, ctx))));
    const limited = results.filter((e) => e?.code === "rate_limited").length;
    expect(limited).toBeGreaterThanOrEqual(22); // 8 hakkın dışındakilerin hepsi engellenir
  });

  it("çıkış oturumu iptal eder", async () => {
    const u = await makeUser("ayse@example.edu.tr");
    const s = await login({ email: u.email, password: PASSWORD }, ctx);
    await logout(s.token, u.id);
    expect(await validateSession(s.token)).toBeNull();
  });

  it("oturum süresi dolunca ve boşta kalınca geçersiz olur", async () => {
    const u = await makeUser("ayse@example.edu.tr");
    const clock = new FakeClock();
    const s1 = await login({ email: u.email, password: PASSWORD }, ctx, clock);
    clock.advance(13 * 3600_000); // 12 saat boşta
    expect(await validateSession(s1.token, clock)).toBeNull();
    const s2 = await login({ email: u.email, password: PASSWORD }, ctx, clock);
    // Her 11 saatte bir kullanılan oturum boşta kalmaz; ama 7 günlük (168 saat) mutlak süre yine de bitirir.
    for (let i = 0; i < 15; i++) { clock.advance(11 * 3600_000); expect(await validateSession(s2.token, clock)).not.toBeNull(); } // 165 saat
    clock.advance(11 * 3600_000); // 176 saat
    expect(await validateSession(s2.token, clock)).toBeNull();
  });

  it("pasifleştirilen kullanıcının açık oturumu hemen düşer ve giriş yapamaz", async () => {
    const admin = await makeUser("admin@example.edu.tr", { admin: true });
    const u = await makeUser("ayse@example.edu.tr");
    const s = await login({ email: u.email, password: PASSWORD }, ctx);
    await setUserActive(await actorOf(admin.id), u.id, false);
    expect(await validateSession(s.token)).toBeNull();
    expect((await code(login({ email: u.email, password: PASSWORD }, ctx)))?.code).toBe("unauthenticated");
    await setUserActive(await actorOf(admin.id), u.id, true);
    expect(await login({ email: u.email, password: PASSWORD }, ctx)).toBeTruthy();
  });

  it("yönetici olmayan kullanıcı hesap pasifleştiremez", async () => {
    const a = await makeUser("a@example.edu.tr"), b = await makeUser("b@example.edu.tr");
    expect((await code(setUserActive(await actorOf(a.id), b.id, false)))?.code).toBe("forbidden");
  });
});

describe("kabul 05: geçici kimlik bilgisi yeniden kullanılamaz", () => {
  it("aktivasyon bağlantısı yalnızca bir kez çalışır", async () => {
    const u = await createUser({ email: "yeni@example.edu.tr", fullName: "Yeni" });
    const token = await issueToken(u.id, "activation");
    await completeWithToken("activation", token, "Ilk-Parolam-12345");
    expect((await code(completeWithToken("activation", token, "Baska-Parola-12345")))?.code).toBe("validation");
    // ilk parola geçerli kalır, ikinci denemeyle değiştirilemedi
    expect(await login({ email: u.email, password: "Ilk-Parolam-12345" }, ctx)).toBeTruthy();
  });

  it("aynı jeton PARALEL iki istekte yalnızca birinde başarılı olur", async () => {
    const u = await createUser({ email: "yeni@example.edu.tr", fullName: "Yeni" });
    const token = await issueToken(u.id, "activation");
    const res = await Promise.all([1, 2, 3, 4].map((i) => code(completeWithToken("activation", token, `Parola-Deneme-${i}-xx`))));
    expect(res.filter((e) => e === null)).toHaveLength(1);
  });

  it("süresi dolan jeton reddedilir", async () => {
    const u = await createUser({ email: "yeni@example.edu.tr", fullName: "Yeni" });
    const clock = new FakeClock();
    const token = await issueToken(u.id, "password_reset", clock);
    clock.advance(61 * 60_000);
    expect((await code(completeWithToken("password_reset", token, "Yeni-Parola-12345", clock)))?.code).toBe("validation");
  });

  it("şifre sıfırlama jetonu aktivasyon için kullanılamaz (tür ayrımı)", async () => {
    const u = await createUser({ email: "yeni@example.edu.tr", fullName: "Yeni" });
    const token = await issueToken(u.id, "password_reset");
    expect((await code(completeWithToken("activation", token, "Yeni-Parola-12345")))?.code).toBe("validation");
  });

  it("yeni jeton istenince eskisi geçersiz olur", async () => {
    const u = await createUser({ email: "yeni@example.edu.tr", fullName: "Yeni" });
    const eski = await issueToken(u.id, "activation");
    await issueToken(u.id, "activation");
    expect((await code(completeWithToken("activation", eski, "Yeni-Parola-12345")))?.code).toBe("validation");
  });

  it("sıfırlama eski oturumları düşürür; hesap yokken aynı yanıt döner", async () => {
    const u = await makeUser("ayse@example.edu.tr");
    const s = await login({ email: u.email, password: PASSWORD }, ctx);
    expect(await requestPasswordReset(u.email, ctx)).toEqual({ user: { id: u.id, email: u.email } });
    await completeWithToken("password_reset", await issueToken(u.id, "password_reset"), "Sifirlanan-Parola-1");
    expect(await validateSession(s.token)).toBeNull();
    expect(await requestPasswordReset("yok@example.edu.tr", ctx)).toBeNull();
  });
});

describe("parola ve profil", () => {
  it("parola değişince DİĞER oturumlar kapanır, mevcut oturum kalır", async () => {
    const u = await makeUser("ayse@example.edu.tr");
    const s1 = await login({ email: u.email, password: PASSWORD }, ctx);
    const s2 = await login({ email: u.email, password: PASSWORD }, ctx);
    const v2 = (await validateSession(s2.token))!;
    await changePassword(await actorOf(u.id), { sessionId: v2.sessionId }, PASSWORD, "Degisen-Parola-123");
    expect(await validateSession(s1.token)).toBeNull();
    expect(await validateSession(s2.token)).not.toBeNull();
  });

  it("yanlış mevcut parola ve kısa yeni parola reddedilir", async () => {
    const u = await makeUser("ayse@example.edu.tr");
    const a = await actorOf(u.id);
    expect((await code(changePassword(a, { sessionId: "x" }, "yanlis-mevcut-1", "Degisen-Parola-123")))?.code).toBe("validation");
    expect((await code(changePassword(a, { sessionId: "x" }, PASSWORD, "kisa")))?.code).toBe("validation");
  });

  it("profil yalnızca sahibince güncellenir; başkası için 'bulunamadı' döner", async () => {
    const a = await makeUser("a@example.edu.tr"), b = await makeUser("b@example.edu.tr");
    await updateProfile(await actorOf(a.id), a.id, { fullName: "Ayşe Yılmaz", phone: "0555 123 45 67" });
    expect((await code(updateProfile(await actorOf(a.id), b.id, { fullName: "Hacker" })))?.code).toBe("not_found");
    expect((await code(updateProfile(await actorOf(a.id), a.id, { fullName: "x" })))?.code).toBe("validation");
  });
});

describe("mükerrer hesap veritabanı seviyesinde engellenir", () => {
  it("aynı e-posta (büyük/küçük harf farkıyla bile) ikinci kez açılamaz", async () => {
    await createUser({ email: "ayse@example.edu.tr", fullName: "A" });
    expect((await code(createUser({ email: "AYSE@Example.edu.tr", fullName: "B" })))?.code).toBe("conflict");
  });

  it("uygulamayı atlayıp büyük harfli e-posta yazmak CHECK kısıtına takılır", async () => {
    await expect(db().execute(sql`insert into users (email, full_name) values ('BUYUK@example.edu.tr', 'x')`)).rejects.toThrow();
  });
});

describe("etkinlik üyeliği", () => {
  it("bir etkinliğe birden fazla organizatör ve bir kişiye birden fazla rol atanabilir", async () => {
    const admin = await makeUser("admin@example.edu.tr", { admin: true });
    const [o1, o2] = [await makeUser("o1@example.edu.tr"), await makeUser("o2@example.edu.tr")];
    const ev = await makeEvent("jam-2027");
    await grant(admin.id, o1.id, ev.id, "organizer");
    await grant(admin.id, o2.id, ev.id, "organizer");
    await grant(admin.id, o1.id, ev.id, "instructor"); // aynı kişi, aynı etkinlik, ikinci rol
    expect(await grant(admin.id, o1.id, ev.id, "instructor")).toBeNull(); // tekrar: mükerrer yok
    const rows = await db().select().from(eventMemberships);
    expect(rows).toHaveLength(3);
    const a = (await loadActor(o1.id))!.actor;
    expect(can(a, "member.manage", { eventId: ev.id })).toBe(true);
  });

  it("organizatör yalnızca KENDİ etkinliğine atama yapabilir", async () => {
    const admin = await makeUser("admin@example.edu.tr", { admin: true });
    const org = await makeUser("org@example.edu.tr"), kisi = await makeUser("kisi@example.edu.tr");
    const [e1, e2] = [await makeEvent("e1"), await makeEvent("e2")];
    await grant(admin.id, org.id, e1.id, "organizer");
    const a = await actorOf(org.id);
    expect(await assignMember(a, { userId: kisi.id, eventId: e1.id, role: "participant" })).toBeTruthy();
    expect((await code(assignMember(a, { userId: kisi.id, eventId: e2.id, role: "participant" })))?.code).toBe("forbidden");
  });

  it("IDOR: başka etkinliğin üyeliğini silmeye çalışmak 'bulunamadı' döner ve kayıt silinmez", async () => {
    const admin = await makeUser("admin@example.edu.tr", { admin: true });
    const org1 = await makeUser("o1@example.edu.tr"), kisi = await makeUser("kisi@example.edu.tr");
    const [e1, e2] = [await makeEvent("e1"), await makeEvent("e2")];
    await grant(admin.id, org1.id, e1.id, "organizer");
    const m = (await grant(admin.id, kisi.id, e2.id, "participant"))!;
    expect((await code(removeMember(await actorOf(org1.id), m.id)))?.code).toBe("not_found");
    expect(await db().select().from(eventMemberships).where(sql`id = ${m.id}`)).toHaveLength(1);
  });

  it("kabul 07: üyesi olmadığı etkinliğin paneline erişim engellenir", async () => {
    const admin = await makeUser("admin@example.edu.tr", { admin: true });
    const kisi = await makeUser("kisi@example.edu.tr");
    const [e1, e2] = [await makeEvent("e1"), await makeEvent("e2")];
    await grant(admin.id, kisi.id, e1.id, "participant");
    const a = await actorOf(kisi.id);
    expect(can(a, "event.panel.access", { eventId: e1.id })).toBe(true);
    expect(can(a, "event.panel.access", { eventId: e2.id })).toBe(false);
  });

  it("yetkisiz kullanıcı atama yapamaz; geçersiz rol reddedilir", async () => {
    const admin = await makeUser("admin@example.edu.tr", { admin: true });
    const kisi = await makeUser("kisi@example.edu.tr");
    const e = await makeEvent("e1");
    expect((await code(assignMember(await actorOf(kisi.id), { userId: kisi.id, eventId: e.id, role: "organizer" })))?.code).toBe("forbidden");
    expect((await code(assignMember(await actorOf(admin.id), { userId: kisi.id, eventId: e.id, role: "hacker" as never })))?.code).toBe("validation");
  });
});

describe("denetim kaydı", () => {
  it("kritik işlemler kaydedilir ve kayıt değiştirilemez/silinemez (append-only)", async () => {
    const u = await makeUser("ayse@example.edu.tr");
    await login({ email: u.email, password: PASSWORD }, ctx);
    const rows = (await db().execute(sql`select action from audit_log order by id`)).rows.map((r) => (r as { action: string }).action);
    expect(rows).toContain("auth.login");
    expect(rows).toContain("user.create");
    await expect(db().execute(sql`update audit_log set action = 'x'`)).rejects.toThrow();
    await expect(db().execute(sql`delete from audit_log`)).rejects.toThrow();
  });

  it("denetim kaydında parola veya jeton bulunmaz", async () => {
    const u = await makeUser("ayse@example.edu.tr");
    await login({ email: u.email, password: PASSWORD }, ctx);
    const dump = JSON.stringify((await db().execute(sql`select * from audit_log`)).rows);
    expect(dump).not.toContain(PASSWORD);
  });
});

describe("yönetim: kullanıcı ve üye listeleri", () => {
  it("kullanıcı listesi/hesap açma yalnızca sistem yöneticisine açık", async () => {
    const admin = await makeUser("admin@example.edu.tr", { admin: true });
    const kisi = await makeUser("kisi@example.edu.tr");
    expect((await code(listUsers(await actorOf(kisi.id))))?.code).toBe("forbidden");
    expect((await code(createUserByAdmin(await actorOf(kisi.id), { email: "x@example.edu.tr", fullName: "Xx Yy" })))?.code).toBe("forbidden");
    expect((await listUsers(await actorOf(admin.id))).length).toBe(2);
    const created = await createUserByAdmin(await actorOf(admin.id), { email: "Yeni@Example.edu.tr", fullName: "Yeni Kişi" });
    expect(created.email).toBe("yeni@example.edu.tr");
    expect((await code(createUserByAdmin(await actorOf(admin.id), { email: "yeni@example.edu.tr", fullName: "Yeni Kişi" })))?.code).toBe("conflict");
  });

  it("yönetici kendi hesabını pasifleştiremez", async () => {
    const admin = await makeUser("admin@example.edu.tr", { admin: true });
    expect((await code(setUserActive(await actorOf(admin.id), admin.id, false)))?.code).toBe("validation");
  });

  it("üye listesi ve e-postayla rol atama yalnızca o etkinliğin organizatörüne açık; çoklu organizatör mümkün", async () => {
    const admin = await makeUser("admin@example.edu.tr", { admin: true });
    const org1 = await makeUser("org1@example.edu.tr");
    const org2 = await makeUser("org2@example.edu.tr");
    const diger = await makeUser("diger@example.edu.tr");
    const e1 = await makeEvent("e1");
    const e2 = await makeEvent("e2");
    await grant(admin.id, org1.id, e1.id, "organizer");
    await grant(admin.id, diger.id, e2.id, "organizer"); // başka etkinliğin organizatörü

    const a1 = await actorOf(org1.id);
    await assignMemberByEmail(a1, { email: "ORG2@example.edu.tr", eventId: e1.id, role: "organizer" });
    expect((await listEventMembers(await actorOf(org1.id), e1.id)).map((m) => m.email).sort()).toEqual(["org1@example.edu.tr", "org2@example.edu.tr"]);
    expect(await assignMemberByEmail(a1, { email: org2.email, eventId: e1.id, role: "organizer" })).toBeNull(); // yinelenen atama zararsız

    // başka etkinliğin organizatörü: liste 404, atama 403
    const ad = await actorOf(diger.id);
    expect((await code(listEventMembers(ad, e1.id)))?.code).toBe("not_found");
    expect((await code(assignMemberByEmail(ad, { email: org2.email, eventId: e1.id, role: "jury" })))?.code).toBe("forbidden");
    expect((await code(assignMemberByEmail(a1, { email: "yok@example.edu.tr", eventId: e1.id, role: "jury" })))?.code).toBe("not_found");
  });
});

describe("öğrenci kaydı (PDF 03: yalnızca BAÜN e-postası)", () => {
  it("izinli alan adıyla hesap açılır; hesap aktivasyonla (e-posta doğrulaması) doğrulanmış olur", async () => {
    const r = await registerStudent({ email: "Ayse@Ogr.example.edu.tr", fullName: "Ayşe Yılmaz" }, ctx);
    expect(r?.user.email).toBe("ayse@ogr.example.edu.tr");
    const before = (await db().execute(sql`select email_verified_at, password_hash from users`)).rows[0] as { email_verified_at: unknown; password_hash: unknown };
    expect(before.email_verified_at).toBeNull();
    expect(before.password_hash).toBeNull(); // doğrulanmadan giriş yapılamaz
    await completeWithToken("activation", await issueToken(r!.user.id, "activation"), PASSWORD);
    const after = (await db().execute(sql`select email_verified_at from users`)).rows[0] as { email_verified_at: unknown };
    expect(after.email_verified_at).not.toBeNull();
  });

  it("izinli olmayan alan adı reddedilir (benzer alan adları dahil)", async () => {
    for (const email of ["x@gmail.com", "x@example.edu.tr.evil.com", "x@evilexample.edu.tr"]) {
      expect((await code(registerStudent({ email, fullName: "Ali Veli" }, ctx)))?.code, email).toBe("validation");
    }
    expect((await db().execute(sql`select count(*)::int as n from users`)).rows[0]).toMatchObject({ n: 0 });
  });

  it("hesap var/yok aynı sonucu verir; aktivasyon bekleyene bağlantı yenilenir, aktif hesaba hiçbir şey gönderilmez", async () => {
    const fresh = await registerStudent({ email: "yeni@example.edu.tr", fullName: "Yeni Kişi" }, ctx);
    expect(fresh).not.toBeNull();
    expect(await registerStudent({ email: "yeni@example.edu.tr", fullName: "Yeni Kişi" }, ctx)).not.toBeNull(); // henüz aktive değil: yenile
    await completeWithToken("activation", await issueToken(fresh!.user.id, "activation"), PASSWORD);
    expect(await registerStudent({ email: "yeni@example.edu.tr", fullName: "Yeni Kişi" }, ctx)).toBeNull(); // aktif: gönderilmez
    const admin = await makeUser("admin@example.edu.tr", { admin: true });
    expect(await registerStudent({ email: admin.email, fullName: "Başka Biri" }, ctx)).toBeNull();
  });

  it("eşzamanlı aynı kayıt tek hesap açar; e-posta başına 3, IP başına 10 sınırı", async () => {
    const rs = await Promise.all(Array.from({ length: 5 }, () => registerStudent({ email: "ayni@example.edu.tr", fullName: "Aynı Kişi" }, ctx)));
    expect((await db().execute(sql`select count(*)::int as n from users`)).rows[0]).toMatchObject({ n: 1 });
    expect(rs.filter((r) => r !== null).length).toBeGreaterThanOrEqual(1);
    for (let i = 0; i < 10; i++) await registerStudent({ email: `k${i}@example.edu.tr`, fullName: "Kişi Kişi" }, { ip: "10.9.9.9" }).catch(() => null);
    expect((await code(registerStudent({ email: "son@example.edu.tr", fullName: "Son Kişi" }, { ip: "10.9.9.9" })))?.code).toBe("rate_limited");
  });
});
