// SADECE sentetik veri: uydurma kişiler, @demo.example alan adı. Gerçek öğrenci verisi asla buraya girmez.
// Çalıştırma: npm run db:seed   (idempotent: tekrar çalıştırmak mükerrer kayıt üretmez)
import { createHash, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { admissionOffers } from "@/modules/admissions/schema";
import { applications, departments, faculties } from "@/modules/applications/schema";
import { attendanceRecords } from "@/modules/attendance/schema";
import { budgetExpenses, budgetLines, equipmentLoans, inventoryItems, meals, organizerTasks, sponsorContributions } from "@/modules/budget/schema";
import { certificates } from "@/modules/certificates/schema";
import { creativeInputs } from "@/modules/creative/schema";
import { events, eventShowcaseItems, eventStages, eventThemes, eventThemeVersions } from "@/modules/events/schema";
import { files } from "@/modules/files/schema";
import { getStorage } from "@/modules/files/storage";
import type { Role } from "@/modules/identity/authorization";
import { users } from "@/modules/identity/schema";
import { assignMember, completeWithToken, createUser, issueToken, loadActor } from "@/modules/identity/service";
import { devlogEntries, jamDeadlines, jamThemes, supportRequests, teamLinks, teamTasks } from "@/modules/jam/schema";
import { awardResults, awards, juryAssignments, juryCriteria, juryCriteriaSets, juryEvaluations, juryScores } from "@/modules/judging/schema";
import { mediaAlbums, mediaComments, mediaItems, mediaLikes, mediaTags } from "@/modules/media/schema";
import { announcements, inAppNotifications } from "@/modules/notifications/schema";
import { payrollEntries } from "@/modules/payroll/schema";
import { applicationEvaluations, selectionCriteria, selectionDecisions } from "@/modules/selection/schema";
import { gameFinalizations, games, gameVersions } from "@/modules/submissions/schema";
import { teamMembers, teams } from "@/modules/teams/schema";
import { trainingInstructors, trainingMaterials, trainingQuestions, trainingSessions } from "@/modules/training/schema";

const PASSWORD = process.env.SEED_PASSWORD ?? (process.env.NODE_ENV === "production" ? "" : "Demo-Parola-2027!");
if (!PASSWORD) throw new Error("Üretimde SEED_PASSWORD zorunlu (varsayılan parola yalnızca geliştirme içindir).");

const TR = (s: string) => new Date(`${s}+03:00`); // sentetik tarihler İstanbul saatiyle

/** Yürüyen kampın tarihleri yükleme gününe göredir: site ne zaman kurulursa kurulsun teslim ve oylama açık görünür. */
const day = (offset: number, hour = 10) => {
  const d = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(new Date(Date.now() + offset * 86_400_000));
  return TR(`${d}T${String(hour).padStart(2, "0")}:00:00`);
};
const CAMP = { deadline: day(-30, 23), start: day(-18), session1: day(-17), session2: day(-16, 14), jam: day(-10), submit: day(30, 18), result: day(37, 15) };

const EVENTS = [
  {
    slug: "game-jam-2027",
    name: "BAUNTEK Game Jam IV",
    year: 2027,
    status: "published" as const,
    kind: "Oyun geliştirme kampı ve 48 saatlik Game Jam",
    tagline: "Kendi oyununu geliştirmek isteyen tüm BAÜN öğrencileri başvurabilir.",
    description: "Önce eğitim kampı, ardından 48 saatlik Game Jam. Başvuru sonuçlanınca takımlar kurulur, tema yarışmanın ilk saatinde açıklanır.",
    rules: "Takımlar 2–5 kişidir. Tema, yarışma başlangıcında açıklanır.",
    applicationDeadline: TR("2027-11-24T23:59:00"),
    startsAt: TR("2027-12-20T10:00:00"),
    endsAt: TR("2027-12-22T18:00:00"),
  },
  {
    slug: "game-jam-kamp-2026",
    name: "BAUNTEK Kış Kampı",
    year: 2026,
    status: "published" as const,
    kind: "Devam eden kamp ve Game Jam",
    tagline: "Eğitim bitti, beş takım oyununu geliştiriyor.",
    description: "Kış dönemi kampı. Takımlar son teslime kadar sürüm yükleyebilir.",
    rules: "HTML5 paketleri kökte index.html içermelidir.",
    applicationDeadline: CAMP.deadline,
    startsAt: CAMP.start, // geçmişte: ana sayfa game-jam-2027'yi gösterir, kamp sürüyor olur
    endsAt: CAMP.result,
  },
  {
    slug: "game-jam-2026",
    name: "Örnek Jam",
    year: 2026,
    status: "archived" as const,
    kind: "Game Jam",
    tagline: "Biten bir etkinliğin arşivde nasıl durduğunu gösterir.",
    description: "Örnek etkinlik: takım, oyun ve ödül uydurmadır. Etkinlik arşivlenince teması sabitlenir, kayıtları değişmez ve oyunları oynanmaya devam eder.",
    applicationDeadline: TR("2026-03-01T23:59:00"),
    startsAt: TR("2026-03-14T10:00:00"),
    endsAt: TR("2026-03-16T18:00:00"),
    archivedAt: TR("2026-03-20T12:00:00"),
  },
];

/** Kampın diğer takımları: organizatör panosundaki her türbin bir takım olsun diye. Kişiler uydurmadır. */
const JAM_TEAMS: { name: string; members: [email: string, fullName: string, role: "programmer" | "designer"][]; tasks: [title: string, status: "todo" | "doing" | "done", who: number][]; devlog?: string; help?: [subject: string, body: string] }[] = [
  {
    name: "Sis Bekçileri",
    members: [["sis1@demo.example", "Deniz Aksoy", "programmer"], ["sis2@demo.example", "Ozan Tekin", "designer"]],
    tasks: [["Fener ışığı mekaniği", "done", 0], ["Sis katmanı çizimi", "done", 1], ["Üç bölüm tasarımı", "doing", 0], ["Ana menü", "done", 1], ["Ses efektleri", "todo", 1]],
    devlog: "Fener artık sisi açıyor, ilk bölüm baştan sona oynanıyor.",
  },
  {
    name: "Kod Rüzgârı",
    members: [["ruzgar1@demo.example", "Elif Sönmez", "programmer"], ["ruzgar2@demo.example", "Barış Uslu", "programmer"]],
    tasks: [["Uçurtma fiziği", "done", 0], ["Rüzgâr yönü göstergesi", "doing", 1], ["Seviye geçişleri", "todo", 0], ["Tarayıcı paketi", "todo", 1]],
    devlog: "Uçurtmanın ipi artık gerçekçi geriliyor.",
    help: ["Tarayıcı paketi açılmıyor", "Yüklediğimiz ZIP içindeki oyun boş ekranla açılıyor, nereye bakmalıyız?"],
  },
  {
    name: "Son Vagon",
    members: [["vagon1@demo.example", "Nehir Koç", "designer"], ["vagon2@demo.example", "Arda Yalın", "programmer"]],
    tasks: [["Tren hareketi", "done", 1], ["Vagon çizimleri", "done", 0], ["Bilet bulmacası", "done", 1], ["Bitiş ekranı", "doing", 0]],
    devlog: "Bilet bulmacası bitti, bitiş ekranı kaldı.",
  },
  {
    name: "Körfez Dalgası",
    members: [["dalga1@demo.example", "İpek Doğan", "programmer"], ["dalga2@demo.example", "Tuna Erdem", "designer"]],
    tasks: [["Tekne kontrolü", "done", 0], ["Dalga animasyonu", "doing", 1], ["Balıkçı görevleri", "todo", 0]],
  },
];

const PEOPLE: { email: string; fullName: string; admin?: boolean; roles: [string, Role][] }[] = [
  { email: "admin@demo.example", fullName: "Sistem Yöneticisi", admin: true, roles: [] },
  {
    email: "organizator@demo.example",
    fullName: "Orhan Organizatör",
    roles: [
      ["game-jam-2027", "organizer"],
      ["game-jam-kamp-2026", "organizer"],
      ["game-jam-2026", "organizer"],
    ],
  },
  {
    email: "egitmen@demo.example",
    fullName: "Ece Eğitmen",
    roles: [
      ["game-jam-2027", "instructor"],
      ["game-jam-kamp-2026", "instructor"],
    ],
  },
  {
    email: "yardimci@demo.example",
    fullName: "Yusuf Yardımcı",
    roles: [["game-jam-kamp-2026", "assistant_instructor"]],
  },
  {
    email: "juri@demo.example",
    fullName: "Jale Jüri",
    roles: [
      ["game-jam-2027", "jury"],
      ["game-jam-kamp-2026", "jury"],
      ["game-jam-2026", "jury"],
    ],
  },
  {
    email: "katilimci@demo.example",
    fullName: "Kaan Katılımcı",
    roles: [
      ["game-jam-kamp-2026", "participant"],
      ["game-jam-2026", "participant"],
    ],
  },
  {
    email: "tasarimci@demo.example",
    fullName: "Defne Tasarımcı",
    roles: [["game-jam-kamp-2026", "participant"]],
  },
  {
    email: "programci2@demo.example",
    fullName: "Emre Geliştirici",
    roles: [["game-jam-kamp-2026", "participant"]],
  },
  ...JAM_TEAMS.flatMap((t) => t.members.map(([email, fullName]) => ({ email, fullName, roles: [["game-jam-kamp-2026", "participant"]] as [string, Role][] }))),
  // Başvuru listesini dolduracak ayrı sentetik adaylar (aday@demo.example E2E için temiz bırakılır!)
  { email: "basvuru1@demo.example", fullName: "Mert Aday (Sentetik)", roles: [] },
  { email: "basvuru2@demo.example", fullName: "Selin Aday (Sentetik)", roles: [] },
  { email: "aday@demo.example", fullName: "Ada Aday", roles: [] }, // E2E: game-jam-2027'de taze başvuru akışı için temiz
  { email: "yabanci@demo.example", fullName: "Yasin Yabancı", roles: [] }, // E2E: hiçbir etkinlikte rolü yok (404 testi)
];

// Örnek fakülte/bölüm listesi (yönetim ekranından düzenlenir).
const FACULTIES: Record<string, string[]> = {
  "Mühendislik Fakültesi": ["Bilgisayar Mühendisliği", "Elektrik-Elektronik Mühendisliği", "Endüstri Mühendisliği", "Yazılım Mühendisliği"],
  "Fen-Edebiyat Fakültesi": ["Matematik", "Fizik", "İstatistik"],
  "Güzel Sanatlar Fakültesi": ["Grafik Tasarım", "Resim"],
};

const SYNTHETIC_PDF = Buffer.from("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n", "latin1");

/** Uygulamanın kullandığı depoya yazar (disk ya da veritabanı); aynı anahtar varsa dokunmaz. */
async function putFile(key: string, data: Buffer) {
  const exists = await getStorage().get(key).then(() => true, () => false);
  if (!exists) await getStorage().put(key, data);
}

/** Strict CSP (`default-src 'self'`) ile tam uyumlu, tarayıcıda oynanabilir sentetik HTML5 mini oyun paketi. */
async function seedHtml5Bundle(title: string, accent: string): Promise<{ manifestKey: string; fileCount: number; totalBytes: number }> {
  const html = Buffer.from(
    `<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>${title}</title><link rel="stylesheet" href="style.css"></head>` +
      `<body><div id="hud"><strong>${title}</strong> — <span id="score">Skor: 0</span> (Yön tuşları veya tıkla)</div>` +
      `<canvas id="c" width="640" height="400"></canvas><script src="game.js"></script></body></html>`,
    "utf8",
  );
  const css = Buffer.from(
    `html,body{margin:0;height:100%;background:#111;color:#fff;font-family:monospace;display:flex;flex-direction:column;align-items:center;justify-content:center}` +
      `#hud{margin-bottom:8px;font-size:14px}canvas{border:3px solid ${accent};background:#1b1b2f;max-width:95vw}`,
    "utf8",
  );
  const js = Buffer.from(
    `const c=document.getElementById("c"),ctx=c.getContext("2d"),sc=document.getElementById("score");` +
      `let px=300,py=200,tx=120,ty=120,score=0;const keys={};` +
      `window.addEventListener("keydown",e=>{keys[e.key]=true});window.addEventListener("keyup",e=>{keys[e.key]=false});` +
      `c.addEventListener("click",e=>{const r=c.getBoundingClientRect();px=(e.clientX-r.left)*(c.width/r.width);py=(e.clientY-r.top)*(c.height/r.height)});` +
      `function loop(){if(keys.ArrowLeft||keys.a)px-=4;if(keys.ArrowRight||keys.d)px+=4;if(keys.ArrowUp||keys.w)py-=4;if(keys.ArrowDown||keys.s)py+=4;` +
      `px=Math.max(16,Math.min(624,px));py=Math.max(16,Math.min(384,py));` +
      `if(Math.hypot(px-tx,py-ty)<26){score++;sc.textContent="Skor: "+score;tx=40+Math.random()*560;ty=40+Math.random()*320;}` +
      `ctx.fillStyle="#1b1b2f";ctx.fillRect(0,0,640,400);` +
      `ctx.fillStyle="${accent}";ctx.fillRect(tx-10,ty-10,20,20);` +
      `ctx.fillStyle="#f9fafb";ctx.beginPath();ctx.arc(px,py,14,0,Math.PI*2);ctx.fill();requestAnimationFrame(loop);}loop();`,
    "utf8",
  );

  const kHtml = randomUUID();
  const kCss = randomUUID();
  const kJs = randomUUID();
  const manifestKey = randomUUID();
  const manifest = {
    files: {
      "index.html": { key: kHtml, mime: "text/html; charset=utf-8" },
      "style.css": { key: kCss, mime: "text/css; charset=utf-8" },
      "game.js": { key: kJs, mime: "application/javascript; charset=utf-8" },
    },
  };
  await putFile(kHtml, html);
  await putFile(kCss, css);
  await putFile(kJs, js);
  await putFile(manifestKey, Buffer.from(JSON.stringify(manifest), "utf8"));
  return { manifestKey, fileCount: 3, totalBytes: html.length + css.length + js.length };
}

async function main() {
  // 1) Fakülte & bölümler
  let fi = 0;
  for (const [fname, deps] of Object.entries(FACULTIES)) {
    await db().insert(faculties).values({ name: fname, sortOrder: fi++ }).onConflictDoNothing();
    const fid = (await db().select().from(faculties).where(eq(faculties.name, fname)))[0]!.id;
    let di = 0;
    for (const d of deps) await db().insert(departments).values({ facultyId: fid, name: d, sortOrder: di++ }).onConflictDoNothing();
  }
  const [muh] = await db().select().from(faculties).where(eq(faculties.name, "Mühendislik Fakültesi"));
  const [gsf] = await db().select().from(faculties).where(eq(faculties.name, "Güzel Sanatlar Fakültesi"));
  const [bm] = await db().select().from(departments).where(and(eq(departments.facultyId, muh!.id), eq(departments.name, "Bilgisayar Mühendisliği")));
  const [gt] = await db().select().from(departments).where(and(eq(departments.facultyId, gsf!.id), eq(departments.name, "Grafik Tasarım")));

  // 2) Etkinlikler
  const eventId = new Map<string, string>();
  for (const e of EVENTS) {
    await db().insert(events).values(e).onConflictDoUpdate({ target: events.slug, set: e });
    eventId.set(e.slug, (await db().select().from(events).where(eq(events.slug, e.slug)))[0]!.id);
  }

  // 2b) Aşama takvimleri ve açık etkinliğin vitrini
  const stagesOf: Record<string, [kind: "application" | "training" | "competition" | "result", startsAt: Date, endsAt: Date][]> = {
    "game-jam-2027": [
      ["application", TR("2026-12-28T09:00:00"), TR("2027-11-24T23:59:00")],
      ["training", TR("2027-12-06T10:00:00"), TR("2027-12-17T17:00:00")],
      ["competition", TR("2027-12-20T10:00:00"), TR("2027-12-22T10:00:00")],
      ["result", TR("2027-12-22T15:00:00"), TR("2027-12-22T18:00:00")],
    ],
    "game-jam-kamp-2026": [
      ["application", day(-45, 9), CAMP.deadline],
      ["training", CAMP.session1, new Date(CAMP.session2.getTime() + 2 * 3_600_000)],
      ["competition", CAMP.jam, CAMP.submit],
      ["result", CAMP.result, new Date(CAMP.result.getTime() + 3 * 3_600_000)],
    ],
  };
  for (const [slug, rows] of Object.entries(stagesOf)) {
    for (const [kind, startsAt, endsAt] of rows) {
      await db().insert(eventStages).values({ eventId: eventId.get(slug)!, kind, startsAt, endsAt }).onConflictDoUpdate({ target: [eventStages.eventId, eventStages.kind], set: { startsAt, endsAt } });
    }
  }
  const openId = eventId.get("game-jam-2027")!;
  if ((await db().select().from(eventShowcaseItems).where(eq(eventShowcaseItems.eventId, openId))).length === 0) {
    await db().insert(eventShowcaseItems).values([
      { eventId: openId, kind: "instructor", title: "Ece Eğitmen", body: "Godot ile iki boyutlu oyun ve tarayıcıya aktarma.", sortOrder: 0 },
      { eventId: openId, kind: "instructor", title: "Yusuf Yardımcı", body: "Piksel çizim, ses ve oyun hissi.", sortOrder: 1 },
      { eventId: openId, kind: "sponsor", title: "Örnek Yazılım", sortOrder: 0 },
      { eventId: openId, kind: "sponsor", title: "Örnek Kahve", sortOrder: 1 },
      { eventId: openId, kind: "faq", title: "Hiç oyun yapmadım, başvurabilir miyim?", body: "Evet. Kamp temelden başlar. Başvuruda ilgini ve denediklerini anlatman yeterli.", sortOrder: 0 },
      { eventId: openId, kind: "faq", title: "Takımımı kendim kurabilir miyim?", body: "Takımlar kamp sonunda yazılımcı ve tasarımcı dengesine göre kurulur.", sortOrder: 1 },
      { eventId: openId, kind: "faq", title: "Hangi araçları kullanabilirim?", body: "Oyun tarayıcıda çalıştığı sürece araç serbest. Teslim, kökünde index.html olan bir ZIP paketidir.", sortOrder: 2 },
      { eventId: openId, kind: "faq", title: "Başvurumu sonradan değiştirebilir miyim?", body: "Son başvuru tarihine kadar başvuru sayfandan güncelleyebilirsin.", sortOrder: 3 },
    ]);
  }

  // 3) Kullanıcılar & roller
  const ids = new Map<string, string>();
  for (const p of PEOPLE) {
    let [u] = await db().select().from(users).where(eq(users.email, p.email));
    if (!u) {
      u = await createUser({ email: p.email, fullName: p.fullName, isSystemAdmin: p.admin });
      await completeWithToken("activation", await issueToken(u.id, "activation"), PASSWORD);
    }
    ids.set(p.email, u.id);
  }

  const adminId = ids.get("admin@demo.example")!;
  const orgId = ids.get("organizator@demo.example")!;
  const instId = ids.get("egitmen@demo.example")!;
  const asstId = ids.get("yardimci@demo.example")!;
  const juryId = ids.get("juri@demo.example")!;
  const partId = ids.get("katilimci@demo.example")!;
  const desId = ids.get("tasarimci@demo.example")!;
  const prog2Id = ids.get("programci2@demo.example")!;

  const admin = (await loadActor(adminId))!.actor;
  for (const p of PEOPLE) {
    for (const [slug, role] of p.roles) await assignMember(admin, { userId: ids.get(p.email)!, eventId: eventId.get(slug)!, role });
  }

  // 4) ETKİNLİK 1 (game-jam-2027 — Başvuru dönemi): değerlendirme kriterleri + 2 örnek başvuru (aday@demo.example hariç!)
  const ev27 = eventId.get("game-jam-2027")!;
  const existingCrit27 = await db().select().from(selectionCriteria).where(eq(selectionCriteria.eventId, ev27));
  if (existingCrit27.length === 0) {
    await db().insert(selectionCriteria).values([
      { eventId: ev27, name: "Teknik deneyim / portfolyo", weight: 40, maxScore: 100, sortOrder: 0 },
      { eventId: ev27, name: "Motivasyon ve ekip uyumu", weight: 35, maxScore: 100, sortOrder: 1 },
      { eventId: ev27, name: "Oyun geliştirme ilgisi", weight: 25, maxScore: 100, sortOrder: 2 },
    ]);
  }

  const sampleApplicants = [
    {
      email: "basvuru1@demo.example",
      fullName: "Mert Aday (Sentetik)",
      studentNo: "2024100001",
      facultyId: muh!.id,
      departmentId: bm!.id,
      grade: 2,
      gpa: "3.42",
      category: "programmer",
      studentStatus: "verified",
      technologies: "Godot, GDScript, TypeScript, Git",
      motivation: "İlk oyun projemi ekip arkadaşlarıyla birlikte 48 saatte tamamlamak istiyorum.",
    },
    {
      email: "basvuru2@demo.example",
      fullName: "Selin Aday (Sentetik)",
      studentNo: "2024100002",
      facultyId: gsf!.id,
      departmentId: gt!.id,
      grade: 3,
      gpa: "3.65",
      category: "designer",
      studentStatus: "pending",
      technologies: "Aseprite, Blender, Figma",
      motivation: "2D pixel art karakter ve arayüz tasarımı konusunda aktif rol almak istiyorum.",
    },
  ];
  for (const sa of sampleApplicants) {
    const uid = ids.get(sa.email)!;
    const [exists] = await db().select().from(applications).where(and(eq(applications.eventId, ev27), eq(applications.userId, uid)));
    if (!exists) {
      const storageKey = randomUUID();
      await putFile(storageKey, SYNTHETIC_PDF);
      const [f] = await db()
        .insert(files)
        .values({
          ownerUserId: uid,
          eventId: ev27,
          purpose: "transcript",
          originalName: "ornek-transkript.pdf",
          detectedType: "pdf",
          mimeType: "application/pdf",
          sizeBytes: SYNTHETIC_PDF.length,
          sha256: createHash("sha256").update(SYNTHETIC_PDF).digest("hex"),
          storageKey,
        })
        .returning();
      await db().insert(applications).values({
        eventId: ev27,
        userId: uid,
        status: "submitted",
        studentStatus: sa.studentStatus,
        fullName: sa.fullName,
        studentNo: sa.studentNo,
        phone: "0555 000 00 01",
        facultyId: sa.facultyId,
        departmentId: sa.departmentId,
        grade: sa.grade,
        gpa: sa.gpa,
        category: sa.category,
        transcriptFileId: f!.id,
        technologies: sa.technologies,
        motivation: sa.motivation,
      });
    }
  }

  // 5) ETKİNLİK 2 (game-jam-kamp-2026 — Aktif Kamp + Jam): tüm modüllerde zengin sentetik demo verisi
  const evKamp = eventId.get("game-jam-kamp-2026")!;

  // 5-0) Kamptaki 11 katılımcının geçmişi: başvuru → puan → asil → onaylanmış davet; iki aday yedekte, biri seçilmedi
  if ((await db().select().from(selectionCriteria).where(eq(selectionCriteria.eventId, evKamp))).length === 0) {
    const criteria = await db().insert(selectionCriteria).values([
      { eventId: evKamp, name: "Teknik deneyim / portfolyo", weight: 40, maxScore: 100, sortOrder: 0 },
      { eventId: evKamp, name: "Motivasyon ve ekip uyumu", weight: 35, maxScore: 100, sortOrder: 1 },
      { eventId: evKamp, name: "Oyun geliştirme ilgisi", weight: 25, maxScore: 100, sortOrder: 2 },
    ]).returning();
    const inCamp: [email: string, fullName: string, category: "programmer" | "designer"][] = [
      ["katilimci@demo.example", "Kaan Katılımcı", "programmer"], ["programci2@demo.example", "Emre Geliştirici", "programmer"], ["tasarimci@demo.example", "Defne Tasarımcı", "designer"],
      ...JAM_TEAMS.flatMap((t) => t.members),
    ];
    const outside: typeof inCamp = [["basvuru1@demo.example", "Mert Aday (Sentetik)", "programmer"], ["basvuru2@demo.example", "Selin Aday (Sentetik)", "designer"], ["yabanci@demo.example", "Yasin Yabancı", "programmer"]];
    const rank = { programmer: 0, designer: 0 };
    for (const [i, [email, fullName, category]] of [...inCamp, ...outside].entries()) {
      const uid = ids.get(email)!, accepted = i < inCamp.length, last = i === inCamp.length + outside.length - 1;
      const key = randomUUID();
      await putFile(key, SYNTHETIC_PDF);
      const [f] = await db().insert(files).values({
        ownerUserId: uid, eventId: evKamp, purpose: "transcript", originalName: "ornek-transkript.pdf", detectedType: "pdf", mimeType: "application/pdf",
        sizeBytes: SYNTHETIC_PDF.length, sha256: createHash("sha256").update(SYNTHETIC_PDF).digest("hex"), storageKey: key,
      }).returning();
      const score = last ? 38 : 92 - i * 3, status = accepted ? "accepted" : last ? "rejected" : "waitlisted";
      const [app] = await db().insert(applications).values({
        eventId: evKamp, userId: uid, status, studentStatus: last ? "pending" : "verified", fullName, studentNo: String(2024200001 + i), phone: "0555 000 00 02",
        facultyId: category === "designer" ? gsf!.id : muh!.id, departmentId: category === "designer" ? gt!.id : bm!.id, grade: (i % 4) + 1, gpa: (3.7 - i * 0.07).toFixed(2), category, transcriptFileId: f!.id,
        technologies: category === "designer" ? "Aseprite, Figma" : "Godot, Git", motivation: "Bir takımla baştan sona bir oyun bitirmek istiyorum.", createdAt: day(-40 + i, 12), updatedAt: day(-40 + i, 12),
      }).returning();
      await db().insert(applicationEvaluations).values({ applicationId: app!.id, evaluatorUserId: orgId, scores: Object.fromEntries(criteria.map((c) => [c.id, score])), totalScore: score.toFixed(2) });
      await db().insert(selectionDecisions).values({ applicationId: app!.id, eventId: evKamp, decision: status, rankOrder: last ? null : accepted ? ++rank[category] : 1, decidedBy: orgId, decidedAt: day(-28) });
      if (accepted) await db().insert(admissionOffers).values({ eventId: evKamp, applicationId: app!.id, userId: uid, category, status: "confirmed", expiresAt: day(-21, 23), respondedAt: day(-25), invitedBy: orgId, createdAt: day(-27), updatedAt: day(-25) });
    }
  }

  // 5a) Eğitim oturumları, materyaller, Q&A, yoklama ve hakediş
  let kampSessions = await db().select().from(trainingSessions).where(eq(trainingSessions.eventId, evKamp));
  if (kampSessions.length === 0) {
    kampSessions = await db()
      .insert(trainingSessions)
      .values([
        {
          eventId: evKamp,
          title: "Godot 4 ile 2D Platformer Temelleri",
          description: "Sahne yapısı, fizik düğümleri ve HTML5 dışa aktarım adımları.",
          location: "Mühendislik Fak. B-104",
          startsAt: CAMP.session1,
          endsAt: new Date(CAMP.session1.getTime() + 2 * 3_600_000),
          plannedMinutes: 120,
        },
        {
          eventId: evKamp,
          title: "Oyun Tasarımı, Ses ve Pixel Art Atölyesi",
          description: "Kısıtlı sürede tutarlı görsel dil ve oyun döngüsü oluşturma.",
          location: "BAUNTEK Atölye",
          startsAt: CAMP.session2,
          endsAt: new Date(CAMP.session2.getTime() + 2 * 3_600_000),
          plannedMinutes: 120,
        },
      ])
      .returning();

    const s1 = kampSessions[0]!;
    const s2 = kampSessions[1]!;

    await db().insert(trainingInstructors).values([
      { sessionId: s1.id, userId: instId, role: "instructor" },
      { sessionId: s1.id, userId: asstId, role: "assistant_instructor" },
      { sessionId: s2.id, userId: instId, role: "instructor" },
    ]).onConflictDoNothing();

    await db().insert(trainingMaterials).values([
      { sessionId: s1.id, title: "Godot 4 Web Export Rehberi", kind: "link", url: "https://docs.godotengine.org/en/stable/", uploadedBy: instId },
      { sessionId: s2.id, title: "Renk Paleti ve Piksel Izgara Notları", kind: "note", body: "16x16 ve 32x32 sprite oranlarını baştan sabitleyin.", uploadedBy: instId },
    ]);

    await db().insert(trainingQuestions).values([
      {
        sessionId: s1.id,
        authorUserId: partId,
        question: "HTML5 export alırken SharedArrayBuffer kapatılmalı mı?",
        answer: "Evet, tek iş parçacıklı (single-threaded) web export seçmeniz tarayıcı uyumluluğu için en iyisidir.",
        answeredBy: instId,
        answeredAt: day(-17, 12),
      },
      {
        sessionId: s2.id,
        authorUserId: desId,
        question: "Arka plan müzikleri için ücretsiz telifsiz kaynak önerir misiniz?",
      },
    ]);

    await db().insert(attendanceRecords).values([
      { eventId: evKamp, sessionId: s1.id, userId: partId, status: "present", method: "qr", recordedBy: instId },
      { eventId: evKamp, sessionId: s2.id, userId: partId, status: "present", method: "qr", recordedBy: instId },
      { eventId: evKamp, sessionId: s1.id, userId: desId, status: "present", method: "manual", recordedBy: instId },
      { eventId: evKamp, sessionId: s2.id, userId: desId, status: "absent", method: "manual", recordedBy: instId },
      { eventId: evKamp, sessionId: s1.id, userId: prog2Id, status: "present", method: "qr", recordedBy: instId },
      { eventId: evKamp, sessionId: s2.id, userId: prog2Id, status: "late", method: "manual", recordedBy: instId },
      ...JAM_TEAMS.flatMap((t) => t.members).flatMap(([email], i) => [s1, s2].map((se) => ({
        eventId: evKamp, sessionId: se.id, userId: ids.get(email)!, recordedBy: instId, method: "qr" as const, status: i === 6 && se === s2 ? ("absent" as const) : ("present" as const),
      }))),
    ]).onConflictDoNothing();

    await db().insert(payrollEntries).values([
      {
        eventId: evKamp,
        sessionId: s1.id,
        userId: instId,
        role: "instructor",
        plannedMinutes: 120,
        actualMinutes: 120,
        hourlyRate: "500.00",
        grossAmount: "1000.00",
        status: "approved",
        approvedBy: orgId,
        approvedAt: day(-15),
      },
      {
        eventId: evKamp,
        sessionId: s1.id,
        userId: asstId,
        role: "assistant_instructor",
        plannedMinutes: 120,
        actualMinutes: 120,
        hourlyRate: "300.00",
        grossAmount: "600.00",
        status: "pending",
      },
    ]).onConflictDoNothing();
  }

  // 5b) Yaratıcı girdiler + Takım + Jam tema/görev/devlog/destek
  await db().insert(creativeInputs).values([
    { eventId: evKamp, userId: partId, concepts: ["Yankı", "Saat Kulesi"], colors: ["#1b1b2f", "#e43f5a"], sentence: "Her adımının yankısı geçmişte bir kapıyı açıyor." },
    { eventId: evKamp, userId: desId, concepts: ["Fener", "Sis"], colors: ["#162447", "#f5a623"], sentence: "Sis dağıldığında şehir yeniden şekilleniyor." },
  ]).onConflictDoNothing();

  let [kampTeam] = await db().select().from(teams).where(and(eq(teams.eventId, evKamp), eq(teams.name, "Piksel Kaşifleri")));
  if (!kampTeam) {
    [kampTeam] = await db().insert(teams).values({ eventId: evKamp, name: "Piksel Kaşifleri" }).returning();
    await db().insert(teamMembers).values([
      { teamId: kampTeam!.id, eventId: evKamp, userId: partId, roleInTeam: "programmer" },
      { teamId: kampTeam!.id, eventId: evKamp, userId: desId, roleInTeam: "designer" },
      { teamId: kampTeam!.id, eventId: evKamp, userId: prog2Id, roleInTeam: "programmer" },
    ]);
  }
  await db().insert(jamThemes).values({
    eventId: evKamp,
    theme: "Zamanın Kıyısında Yankı",
    revealAt: CAMP.jam,
    setBy: orgId,
  }).onConflictDoNothing();
  await db().insert(jamDeadlines).values({
    eventId: evKamp,
    submissionDeadline: CAMP.submit,
  }).onConflictDoNothing();
  await db().insert(teamLinks).values({
    teamId: kampTeam!.id,
    githubRepoUrl: "https://github.com/bauntek-demo/yanki-koridoru",
    updatedBy: partId,
  }).onConflictDoNothing();
  const existingTasks = await db().select().from(teamTasks).where(eq(teamTasks.teamId, kampTeam!.id));
  if (existingTasks.length === 0) {
    await db().insert(teamTasks).values([
      { teamId: kampTeam!.id, title: "Hareket ve çarpışma", status: "done", createdBy: partId, assigneeId: partId },
      { teamId: kampTeam!.id, title: "Karakter animasyonları", status: "done", createdBy: desId, assigneeId: desId },
      { teamId: kampTeam!.id, title: "Ses dengesi", status: "doing", createdBy: prog2Id, assigneeId: partId },
      { teamId: kampTeam!.id, title: "Tarayıcı paketi", status: "done", createdBy: prog2Id, assigneeId: prog2Id },
    ]);
  }
  const existingDevlogs = await db().select().from(devlogEntries).where(eq(devlogEntries.teamId, kampTeam!.id));
  if (existingDevlogs.length === 0) {
    await db().insert(devlogEntries).values([
      { teamId: kampTeam!.id, authorId: partId, body: "İlk oynanabilir prototip tamamlandı; yankı hedef toplama döngüsü akıcı çalışıyor." },
      { teamId: kampTeam!.id, authorId: desId, body: "Renk paleti ve HUD görünümü netleştirildi." },
    ]);
  }
  for (const t of JAM_TEAMS) {
    const [exists] = await db().select().from(teams).where(and(eq(teams.eventId, evKamp), eq(teams.name, t.name)));
    if (exists) continue;
    const who = t.members.map(([email]) => ids.get(email)!);
    const [team] = await db().insert(teams).values({ eventId: evKamp, name: t.name }).returning();
    await db().insert(teamMembers).values(t.members.map(([, , roleInTeam], i) => ({ teamId: team!.id, eventId: evKamp, userId: who[i]!, roleInTeam })));
    await db().insert(teamTasks).values(t.tasks.map(([title, status, i]) => ({ teamId: team!.id, title, status, createdBy: who[0]!, assigneeId: who[i]! })));
    if (t.devlog) await db().insert(devlogEntries).values({ teamId: team!.id, authorId: who[0]!, body: t.devlog });
    if (t.help) await db().insert(supportRequests).values({ eventId: evKamp, teamId: team!.id, authorId: who[0]!, category: "technical", subject: t.help[0], body: t.help[1], status: "open" });
  }
  const existingSupport = await db().select().from(supportRequests).where(eq(supportRequests.teamId, kampTeam!.id));
  if (existingSupport.length === 0) {
    await db().insert(supportRequests).values([
      {
        eventId: evKamp,
        teamId: kampTeam!.id,
        authorId: partId,
        category: "technical",
        subject: "Canvas çözünürlüğü ölçekleme",
        body: "Iframe içinde canvas oranını bozmadan nasıl sığdırabiliriz?",
        status: "answered",
        answer: "CSS tarafında max-width: 95vw kullanıp iç çözünürlüğü 640x400 sabitlemek yeterli.",
        answeredBy: instId,
        answeredAt: day(-6, 11),
      },
      {
        eventId: evKamp,
        teamId: kampTeam!.id,
        authorId: desId,
        category: "rules",
        subject: "Hazır piksel font kullanımı",
        body: "Açık kaynaklı piksel fontu paket içine koymamız kurallara uygun mu?",
        status: "open",
      },
    ]);
  }

  // 5c) Oynanabilir HTML5 oyun + Jüri kriterleri + Jüri ataması + Ödüller
  let [kampGame] = await db().select().from(games).where(eq(games.slug, "yanki-koridoru"));
  if (!kampGame) {
    const bundle = await seedHtml5Bundle("Yankı Koridoru", "#e43f5a");
    [kampGame] = await db()
      .insert(games)
      .values({
        eventId: evKamp,
        teamId: kampTeam!.id,
        slug: "yanki-koridoru",
        title: "Yankı Koridoru",
        description: "Zamanın kıyısında parlayan yankı küplerini toplayarak skorunu artır! Yön tuşları (veya WASD) ya da tıklayarak oynanır.",
        genre: "Arcade",
        engine: "HTML5 Canvas",
        githubUrl: "https://github.com/bauntek-demo/yanki-koridoru",
        status: "published",
      })
      .returning();
    const [ver] = await db()
      .insert(gameVersions)
      .values({
        gameId: kampGame!.id,
        versionNo: 1,
        kind: "html5",
        notes: "İlk oynanabilir sürüm",
        entryPath: "index.html",
        storagePrefix: bundle.manifestKey,
        fileCount: bundle.fileCount,
        totalBytes: bundle.totalBytes,
        buildStatus: "ready",
        createdBy: partId,
      })
      .returning();
    await db().update(games).set({ finalVersionId: ver!.id }).where(eq(games.id, kampGame!.id));
    await db().insert(gameFinalizations).values({ gameId: kampGame!.id, versionId: ver!.id, finalizedBy: partId });
  }

  const existingJuryCrit = await db().select().from(juryCriteria).where(eq(juryCriteria.eventId, evKamp));
  if (existingJuryCrit.length === 0) {
    // Önce draft olarak oluştur (DB tetikleyicisi kilitli sete kriter eklenmesini engeller), sonra kilitle!
    await db()
      .insert(juryCriteriaSets)
      .values({
        eventId: evKamp,
        status: "draft",
        resultsPublished: false,
        votingOpensAt: day(-5, 9),
        votingClosesAt: day(36, 23),
      })
      .onConflictDoUpdate({ target: juryCriteriaSets.eventId, set: { status: "draft" } });
    await db().insert(juryCriteria).values([
      { eventId: evKamp, key: "gameplay", label: "Oynanış ve eğlence", weight: 35, minScore: 0, maxScore: 10, sortOrder: 0 },
      { eventId: evKamp, key: "theme", label: "Temaya uyum", weight: 25, minScore: 0, maxScore: 10, sortOrder: 1 },
      { eventId: evKamp, key: "art_audio", label: "Görsel ve ses tasarımı", weight: 20, minScore: 0, maxScore: 10, sortOrder: 2 },
      { eventId: evKamp, key: "polish", label: "Teknik bütünlük", weight: 20, minScore: 0, maxScore: 10, sortOrder: 3 },
    ]);
    await db()
      .update(juryCriteriaSets)
      .set({ status: "locked", lockedAt: day(-5, 9), lockedBy: orgId })
      .where(eq(juryCriteriaSets.eventId, evKamp));
    await db().insert(juryAssignments).values({
      eventId: evKamp,
      jurorId: juryId,
      gameId: kampGame!.id,
      assignedBy: orgId,
    }).onConflictDoNothing();
  }
  const existingAwardsKamp = await db().select().from(awards).where(eq(awards.eventId, evKamp));
  if (existingAwardsKamp.length === 0) {
    await db().insert(awards).values([
      { eventId: evKamp, name: "Birincilik Ödülü", kind: "overall_rank", rankN: 1, sortOrder: 0 },
      { eventId: evKamp, name: "Halkın Favorisi", kind: "public_favorite", sortOrder: 1 },
    ]);
  }

  // 5d) Duyuru + Bildirim + Medya albümü + Bütçe
  const existingAnn = await db().select().from(announcements).where(eq(announcements.eventId, evKamp));
  if (existingAnn.length === 0) {
    const [ann] = await db()
      .insert(announcements)
      .values({
        eventId: evKamp,
        title: "Kış Kampı başladı",
        body: "Programını, takımını ve teslim tarihini panelinde bulabilirsin.",
        audienceRoles: [],
        publishAt: CAMP.start,
        status: "sent",
        sentAt: CAMP.start,
        createdBy: orgId,
      })
      .returning();
    for (const uid of [orgId, instId, asstId, juryId, partId, desId, prog2Id]) {
      await db()
        .insert(inAppNotifications)
        .values({ userId: uid, eventId: evKamp, kind: "announcement", sourceId: ann!.id, title: ann!.title, body: ann!.body })
        .onConflictDoNothing();
    }
  }

  const existingAlbums = await db().select().from(mediaAlbums).where(eq(mediaAlbums.eventId, evKamp));
  if (existingAlbums.length === 0) {
    const [shots, notes] = await db().insert(mediaAlbums).values([
      { eventId: evKamp, title: "Oyunlardan kareler", visibility: "public", createdBy: orgId },
      { eventId: evKamp, title: "Takım notları", visibility: "members", createdBy: partId },
    ]).returning();
    const teamIds = new Map((await db().select().from(teams).where(eq(teams.eventId, evKamp))).map((t) => [t.name, t.id]));
    // Sentetik piksel çizimler (db/seed/media); gerçek kişi ya da yer fotoğrafı kullanılmaz.
    for (const [i, [file, album, email, team, caption, likes, comment]] of ([
      ["sis-bekcileri", shots!.id, "sis2@demo.example", "Sis Bekçileri", "Fener artık sisi açıyor", ["tasarimci@demo.example", "vagon1@demo.example", "ruzgar1@demo.example"], ["tasarimci@demo.example", "Işık çok iyi olmuş."]],
      ["kod-ruzgari", shots!.id, "ruzgar1@demo.example", "Kod Rüzgârı", "Uçurtmanın ilk uçuşu", ["sis1@demo.example", "katilimci@demo.example"], null],
      ["son-vagon", shots!.id, "vagon1@demo.example", "Son Vagon", "Bilet bulmacası bu vagonda geçiyor", ["dalga2@demo.example"], null],
      ["yanki-koridoru", shots!.id, "tasarimci@demo.example", "Piksel Kaşifleri", "Koridorun kapak çizimi", ["sis2@demo.example", "programci2@demo.example"], ["sis1@demo.example", "Oynadık, renkler çok yakışmış."]],
      ["renk-paleti", notes!.id, "tasarimci@demo.example", "Piksel Kaşifleri", "Renk paleti ve yürüme kareleri", ["katilimci@demo.example"], null],
      ["bolum-plani", notes!.id, "sis1@demo.example", "Sis Bekçileri", "İkinci bölümün planı", [], null],
    ] as [string, string, string, string, string, string[], [string, string] | null][]).entries()) {
      const author = ids.get(email)!, key = randomUUID(), at = day(-7 + i, 16), data = readFileSync(new URL(`./media/${file}.png`, import.meta.url));
      await putFile(key, data);
      const [f] = await db().insert(files).values({
        ownerUserId: author, eventId: evKamp, purpose: "media", originalName: `${file}.png`, detectedType: "png", mimeType: "image/png",
        sizeBytes: data.length, sha256: createHash("sha256").update(data).digest("hex"), storageKey: key, createdAt: at,
      }).returning();
      const [m] = await db().insert(mediaItems).values({ albumId: album, eventId: evKamp, authorId: author, imageUrl: `/api/images/${f!.id}`, caption, createdAt: at }).returning();
      await db().insert(mediaTags).values({ mediaId: m!.id, teamId: teamIds.get(team)!, createdBy: author });
      if (likes.length > 0) await db().insert(mediaLikes).values(likes.map((e) => ({ mediaId: m!.id, userId: ids.get(e)! })));
      if (comment) await db().insert(mediaComments).values({ mediaId: m!.id, authorId: ids.get(comment[0])!, body: comment[1], createdAt: new Date(at.getTime() + 3_600_000) });
    }
  }

  const existingSponsors = await db().select().from(sponsorContributions).where(eq(sponsorContributions.eventId, evKamp));
  if (existingSponsors.length === 0) {
    await db().insert(sponsorContributions).values([
      { eventId: evKamp, sponsorName: "Sentetik Teknoloji A.Ş.", kind: "cash", amountKurus: 2500000, description: "Ana etkinlik desteği", status: "received", receivedAt: day(-22) },
      { eventId: evKamp, sponsorName: "Kampüs Kahve (Sentetik)", kind: "in_kind", amountKurus: 600000, description: "Kamp boyunca kahve ve çay", status: "received", receivedAt: day(-19) },
    ]);
    const [l1, l2] = await db()
      .insert(budgetLines)
      .values([
        { eventId: evKamp, category: "İkram", title: "Kamp ve Jam yiyecek/içecek", type: "expense", plannedKurus: 1200000 },
        { eventId: evKamp, category: "Baskı", title: "Yaka kartı, afiş ve sticker", type: "expense", plannedKurus: 450000 },
      ])
      .returning();
    await db().insert(budgetExpenses).values([
      { eventId: evKamp, lineId: l1!.id, amountKurus: 450000, description: "Açılış günü ikram ve su alımı", spentAt: day(-18, 9), createdBy: orgId },
      { eventId: evKamp, lineId: l2!.id, amountKurus: 185000, description: "Yaka kartı ve afiş baskısı", spentAt: day(-20, 14), createdBy: orgId },
    ]);
    const [plug, hdmi] = await db().insert(inventoryItems).values([
      { eventId: evKamp, name: "Uzatma prizi (6'lı)", quantity: 15, unitCostKurus: 25000, owner: "BAUNTEK Ekibi" },
      { eventId: evKamp, name: "HDMI kablosu", quantity: 6, unitCostKurus: 18000, owner: "Salon Sorumlusu" },
    ]).returning();
    const loanTeams = new Map((await db().select().from(teams).where(eq(teams.eventId, evKamp))).map((t) => [t.name, t.id]));
    await db().insert(equipmentLoans).values([
      { eventId: evKamp, itemId: plug!.id, teamId: loanTeams.get("Sis Bekçileri")!, quantity: 1, loanedAt: day(-10, 11) },
      { eventId: evKamp, itemId: hdmi!.id, teamId: loanTeams.get("Son Vagon")!, quantity: 1, loanedAt: day(-9, 13), returnedAt: day(-6, 17) },
    ]);
    await db().insert(organizerTasks).values([
      { eventId: evKamp, title: "Yaka kartlarını bastır", assigneeId: orgId, dueAt: day(-19, 17), status: "done" },
      { eventId: evKamp, title: "Açılış ikramını hazırla", assigneeId: orgId, dueAt: day(-18, 9), status: "done" },
      { eventId: evKamp, title: "Açık destek taleplerini yanıtlat", assigneeId: orgId, dueAt: day(2, 17), status: "doing" },
      { eventId: evKamp, title: "Kesinleşen oyunları jüriye ata", assigneeId: orgId, dueAt: day(31, 12), status: "todo" },
      { eventId: evKamp, title: "Ödül töreni salonunu ayırt", dueAt: day(33, 17), status: "todo" },
    ]);
    await db().insert(meals).values([
      { eventId: evKamp, servedAt: day(-18, 10), title: "Açılış ikramı", menu: "Poğaça, çay, su", headcount: 20 },
      { eventId: evKamp, servedAt: day(-17, 12), title: "Öğle yemeği", menu: "Tavuklu ya da sebzeli sandviç, ayran", headcount: 16 },
      { eventId: evKamp, servedAt: day(-10, 15), title: "Jam başlangıcı", menu: "Simit, kahve, çay", headcount: 16 },
      { eventId: evKamp, servedAt: day(37, 16), title: "Ödül töreni ikramı", menu: "Kurabiye, limonata, çay", headcount: 40 },
    ]);
  }

  // 6) ETKİNLİK 3 (game-jam-2026 — Arşiv): sabitlenmiş kendi teması (sonbahar), arşiv oyunu, ödül, geçerli & iptal sertifika
  const ev26 = eventId.get("game-jam-2026")!;
  const [ev26Row] = await db().select().from(events).where(eq(events.id, ev26));
  if (!ev26Row?.archivedThemeVersionId) {
    await db()
      .insert(eventThemes)
      .values({ eventId: ev26, palette: "sonbahar", font: "pixel", homeLayout: "classic" })
      .onConflictDoNothing();
    const [tv] = await db()
      .insert(eventThemeVersions)
      .values({ eventId: ev26, palette: "sonbahar", font: "pixel", homeLayout: "classic", createdBy: orgId })
      .returning();
    await db().update(events).set({ archivedThemeVersionId: tv!.id }).where(eq(events.id, ev26));
  }

  let [archTeam] = await db().select().from(teams).where(and(eq(teams.eventId, ev26), eq(teams.name, "Körfez Kodcuları")));
  if (!archTeam) {
    [archTeam] = await db().insert(teams).values({ eventId: ev26, name: "Körfez Kodcuları" }).returning();
    await db().insert(teamMembers).values({ teamId: archTeam!.id, eventId: ev26, userId: partId, roleInTeam: "programmer" });
  }
  let [archGame] = await db().select().from(games).where(eq(games.slug, "korfez-kosucusu"));
  if (!archGame) {
    const bundle = await seedHtml5Bundle("Körfez Koşucusu", "#16a34a");
    [archGame] = await db()
      .insert(games)
      .values({
        eventId: ev26,
        teamId: archTeam!.id,
        slug: "korfez-kosucusu",
        title: "Körfez Koşucusu",
        description: "Örnek Jam'in birincisi. Işıkları topla, skorunu artır; yön tuşlarıyla ya da tıklayarak oynanır.",
        genre: "Arcade",
        engine: "HTML5 Canvas",
        status: "published",
      })
      .returning();
    const [ver] = await db()
      .insert(gameVersions)
      .values({
        gameId: archGame!.id,
        versionNo: 1,
        kind: "html5",
        notes: "Final arşiv sürümü",
        entryPath: "index.html",
        storagePrefix: bundle.manifestKey,
        fileCount: bundle.fileCount,
        totalBytes: bundle.totalBytes,
        buildStatus: "ready",
        createdBy: partId,
      })
      .returning();
    await db().update(games).set({ finalVersionId: ver!.id }).where(eq(games.id, archGame!.id));
    const [aw] = await db().insert(awards).values({ eventId: ev26, name: "Birincilik Ödülü", kind: "overall_rank", rankN: 1, sortOrder: 0 }).returning();
    await db().insert(awardResults).values({ awardId: aw!.id, gameId: archGame!.id, place: 1, note: "2026 Jüri Birincisi" }).onConflictDoNothing();
  }

  // Arşivin 2. ve 3. oyunu: podyum ve oyun listesi tek kayıtla boş görünmesin
  const others: [team: string, member: string, slug: string, title: string, color: string, text: string, award: string, rank: number][] = [
    ["Zeytin Dalı", "tasarimci@demo.example", "zeytin-avcisi", "Zeytin Avcısı", "#9ccc65", "Düşen zeytinleri yere değmeden topla.", "İkincilik Ödülü", 2],
    ["Poyraz", "programci2@demo.example", "poyraz", "Poyraz", "#4fc3f7", "Rüzgârı arkana al, fenerleri sırayla yak.", "Üçüncülük Ödülü", 3],
  ];
  for (const [team, member, slug, title, color, text, award, rank] of others) {
    if ((await db().select().from(games).where(eq(games.slug, slug))).length > 0) continue;
    const uid = ids.get(member)!;
    await assignMember(admin, { userId: uid, eventId: ev26, role: "participant" });
    const [t] = await db().insert(teams).values({ eventId: ev26, name: team }).returning();
    await db().insert(teamMembers).values({ teamId: t!.id, eventId: ev26, userId: uid, roleInTeam: "programmer" });
    const b = await seedHtml5Bundle(title, color);
    const [g] = await db().insert(games).values({ eventId: ev26, teamId: t!.id, slug, title, description: `${text} Yön tuşlarıyla ya da tıklayarak oynanır.`, genre: "Arcade", engine: "HTML5 Canvas", status: "published" }).returning();
    const [v] = await db().insert(gameVersions).values({ gameId: g!.id, versionNo: 1, kind: "html5", entryPath: "index.html", storagePrefix: b.manifestKey, fileCount: b.fileCount, totalBytes: b.totalBytes, buildStatus: "ready", createdBy: uid }).returning();
    await db().update(games).set({ finalVersionId: v!.id }).where(eq(games.id, g!.id));
    const [a] = await db().insert(awards).values({ eventId: ev26, name: award, kind: "overall_rank", rankN: rank, sortOrder: rank - 1 }).returning();
    await db().insert(awardResults).values({ awardId: a!.id, gameId: g!.id, place: rank }).onConflictDoNothing();
  }

  // Arşivdeki üç katılımcının başvurusu: raporda katılımcı sayısı başvurudan çok görünmesin
  for (const [i, [email, fullName, category]] of ([["katilimci@demo.example", "Kaan Katılımcı", "programmer"], ["tasarimci@demo.example", "Defne Tasarımcı", "designer"], ["programci2@demo.example", "Emre Geliştirici", "programmer"]] as const).entries()) {
    const uid = ids.get(email)!, at = TR("2026-02-20T12:00:00"), key = randomUUID();
    if ((await db().select().from(applications).where(and(eq(applications.eventId, ev26), eq(applications.userId, uid)))).length > 0) continue;
    await putFile(key, SYNTHETIC_PDF);
    const [f] = await db().insert(files).values({
      ownerUserId: uid, eventId: ev26, purpose: "transcript", originalName: "ornek-transkript.pdf", detectedType: "pdf", mimeType: "application/pdf",
      sizeBytes: SYNTHETIC_PDF.length, sha256: createHash("sha256").update(SYNTHETIC_PDF).digest("hex"), storageKey: key,
    }).returning();
    await db().insert(applications).values({
      eventId: ev26, userId: uid, status: "accepted", studentStatus: "verified", fullName, studentNo: String(2024200001 + i), phone: "0555 000 00 02",
      facultyId: category === "designer" ? gsf!.id : muh!.id, departmentId: category === "designer" ? gt!.id : bm!.id, grade: i + 1, gpa: "3.20", category, transcriptFileId: f!.id,
      technologies: category === "designer" ? "Aseprite, Figma" : "Godot, Git", motivation: "Bir takımla baştan sona bir oyun bitirmek istiyorum.", createdAt: at, updatedAt: at,
    });
  }

  // Arşivin jüri puanları: biten etkinliğin sonucu açıklanmış olur; puanlar ödül sırasıyla aynı
  if ((await db().select().from(juryCriteriaSets).where(eq(juryCriteriaSets.eventId, ev26))).length === 0) {
    const at = TR("2026-03-16T18:00:00");
    await db().insert(juryCriteriaSets).values({ eventId: ev26, status: "draft" });
    const crit = await db().insert(juryCriteria).values([
      { eventId: ev26, key: "gameplay", label: "Oynanış ve eğlence", weight: 35, sortOrder: 0 },
      { eventId: ev26, key: "theme", label: "Temaya uyum", weight: 25, sortOrder: 1 },
      { eventId: ev26, key: "art_audio", label: "Görsel ve ses tasarımı", weight: 20, sortOrder: 2 },
      { eventId: ev26, key: "polish", label: "Teknik bütünlük", weight: 20, sortOrder: 3 },
    ]).returning();
    await db().update(juryCriteriaSets).set({ status: "locked", lockedAt: at, lockedBy: orgId, announceAt: at, resultsPublished: true }).where(eq(juryCriteriaSets.eventId, ev26));
    const given: Record<string, [scores: number[], feedback: string]> = {
      "korfez-kosucusu": [[9, 8, 9, 9], "Kontroller akıcı, ilk dakikada eğlendiriyor."],
      "zeytin-avcisi": [[8, 9, 7, 8], "Tema çok iyi kullanılmış, sesler geliştirilebilir."],
      poyraz: [[7, 8, 8, 7], "Atmosfer güçlü, zorluk daha yavaş artabilir."],
    };
    for (const [slug, [scores, feedback]] of Object.entries(given)) {
      const [g] = await db().select().from(games).where(eq(games.slug, slug));
      await db().insert(juryAssignments).values({ eventId: ev26, jurorId: juryId, gameId: g!.id, assignedBy: orgId }).onConflictDoNothing();
      const [ev] = await db().insert(juryEvaluations).values({ eventId: ev26, gameId: g!.id, jurorId: juryId, feedback }).returning();
      await db().insert(juryScores).values(crit.map((c) => ({ evaluationId: ev!.id, criterionId: c.id, score: String(scores[c.sortOrder]) })));
      await db().update(juryEvaluations).set({ status: "approved", approvedAt: at }).where(eq(juryEvaluations.id, ev!.id));
    }
  }

  // Arşiv sertifikaları: 1 geçerli (katilimci), 1 iptal (doğrulama demosu için)
  const existingCerts = await db().select().from(certificates).where(eq(certificates.eventId, ev26));
  if (existingCerts.length === 0) {
    await db().insert(certificates).values([
      {
        eventId: ev26,
        userId: partId,
        kind: "participant",
        serial: "BAUN-2026-DEMO01",
        verifyCode: "demoValidCertCode20260001",
        status: "valid",
        snapshot: {
          fullName: "Kaan Katılımcı",
          eventName: "Örnek Jam",
          eventYear: 2026,
          kindLabel: "Katılım Sertifikası",
          issuedDateTR: "20 Mart 2026",
        },
        issuedBy: orgId,
        issuedAt: TR("2026-03-20T12:00:00"),
      },
      {
        eventId: ev26,
        userId: juryId,
        kind: "jury",
        serial: "BAUN-2026-DEMO02",
        verifyCode: "demoRevokedCertCode202602",
        status: "revoked",
        snapshot: {
          fullName: "Jale Jüri",
          eventName: "Örnek Jam",
          eventYear: 2026,
          kindLabel: "Jüri Teşekkür Belgesi",
          issuedDateTR: "20 Mart 2026",
        },
        issuedBy: orgId,
        issuedAt: TR("2026-03-20T12:00:00"),
        revokedBy: orgId,
        revokedAt: TR("2026-03-21T09:00:00"),
        revokeReason: "Sentetik iptal doğrulama örneği",
      },
    ]);
  }

  console.log(`Seed tamam: ${EVENTS.length} etkinlik, ${PEOPLE.length} demo hesap (parola: ${process.env.SEED_PASSWORD ? "SEED_PASSWORD" : PASSWORD}).`);
  process.exit(0);
}
main().catch((e) => { console.error(e); process.exit(1); });
