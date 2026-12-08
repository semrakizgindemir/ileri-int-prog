// SADECE sentetik veri: uydurma kişiler, @demo.example alan adı. Gerçek öğrenci verisi asla buraya girmez.
// Çalıştırma: npm run db:seed   (idempotent: tekrar çalıştırmak mükerrer kayıt üretmez)
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { events } from "@/modules/events/schema";
import { assignMember, completeWithToken, createUser, issueToken, loadActor } from "@/modules/identity/service";
import { users } from "@/modules/identity/schema";
import type { Role } from "@/modules/identity/authorization";

const PASSWORD = process.env.SEED_PASSWORD ?? (process.env.NODE_ENV === "production" ? "" : "Demo-Parola-2027!");
if (!PASSWORD) throw new Error("Üretimde SEED_PASSWORD zorunlu (varsayılan parola yalnızca geliştirme içindir).");

const EVENTS = [
  { slug: "game-jam-2027", name: "BAUNTEK Game Jam II", year: 2027, status: "published" as const },
  { slug: "game-jam-2026", name: "BAUNTEK Game Jam I", year: 2026, status: "archived" as const },
];

const PEOPLE: { email: string; fullName: string; admin?: boolean; roles: [string, Role][] }[] = [
  { email: "admin@demo.example", fullName: "Sistem Yöneticisi", admin: true, roles: [] },
  { email: "organizator@demo.example", fullName: "Orhan Organizatör", roles: [["game-jam-2027", "organizer"], ["game-jam-2026", "organizer"]] },
  { email: "egitmen@demo.example", fullName: "Ece Eğitmen", roles: [["game-jam-2027", "instructor"]] },
  { email: "juri@demo.example", fullName: "Jale Jüri", roles: [["game-jam-2027", "jury"]] },
  { email: "katilimci@demo.example", fullName: "Kaan Katılımcı", roles: [["game-jam-2027", "participant"], ["game-jam-2026", "participant"]] },
  { email: "yabanci@demo.example", fullName: "Yasin Yabancı", roles: [] }, // hiçbir etkinlikte rolü yok (erişim testleri için)
];

async function main() {
  const eventId = new Map<string, string>();
  for (const e of EVENTS) {
    await db().insert(events).values(e).onConflictDoNothing();
    eventId.set(e.slug, (await db().select().from(events).where(eq(events.slug, e.slug)))[0]!.id);
  }

  const ids = new Map<string, string>();
  for (const p of PEOPLE) {
    let [u] = await db().select().from(users).where(eq(users.email, p.email));
    if (!u) {
      u = await createUser({ email: p.email, fullName: p.fullName, isSystemAdmin: p.admin });
      await completeWithToken("activation", await issueToken(u.id, "activation"), PASSWORD);
    }
    ids.set(p.email, u.id);
  }

  const admin = (await loadActor(ids.get("admin@demo.example")!))!.actor;
  for (const p of PEOPLE) {
    for (const [slug, role] of p.roles) await assignMember(admin, { userId: ids.get(p.email)!, eventId: eventId.get(slug)!, role });
  }
  console.log(`Seed tamam: ${EVENTS.length} etkinlik, ${PEOPLE.length} demo hesap (parola: ${process.env.SEED_PASSWORD ? "SEED_PASSWORD" : PASSWORD}).`);
  process.exit(0);
}
main().catch((e) => { console.error(e); process.exit(1); });
