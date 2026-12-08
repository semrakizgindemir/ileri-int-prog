// SADECE sentetik veri: uydurma kişiler, @demo.example alan adı. Gerçek öğrenci verisi asla buraya girmez.
// Çalıştırma: npm run db:seed   (idempotent: tekrar çalıştırmak mükerrer kayıt üretmez)
import { createHash, randomUUID } from "node:crypto";
import { mkdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { applications, departments, faculties } from "@/modules/applications/schema";
import { attendanceRecords } from "@/modules/attendance/schema";
import { budgetExpenses, budgetLines, inventoryItems, sponsorContributions } from "@/modules/budget/schema";
import { certificates } from "@/modules/certificates/schema";
import { creativeInputs } from "@/modules/creative/schema";
import { events, eventThemes, eventThemeVersions } from "@/modules/events/schema";
import { files } from "@/modules/files/schema";
import type { Role } from "@/modules/identity/authorization";
import { users } from "@/modules/identity/schema";
import { assignMember, completeWithToken, createUser, issueToken, loadActor } from "@/modules/identity/service";
import { devlogEntries, jamDeadlines, jamThemes, supportRequests, teamLinks, teamTasks } from "@/modules/jam/schema";
import { awardResults, awards, juryAssignments, juryCriteria, juryCriteriaSets } from "@/modules/judging/schema";
import { mediaAlbums } from "@/modules/media/schema";
import { announcements, inAppNotifications } from "@/modules/notifications/schema";
import { payrollEntries } from "@/modules/payroll/schema";
import { selectionCriteria } from "@/modules/selection/schema";
import { gameFinalizations, games, gameVersions } from "@/modules/submissions/schema";
import { teamMembers, teams } from "@/modules/teams/schema";
import { trainingInstructors, trainingMaterials, trainingQuestions, trainingSessions } from "@/modules/training/schema";

const PASSWORD = process.env.SEED_PASSWORD ?? (process.env.NODE_ENV === "production" ? "" : "Demo-Parola-2027!");
if (!PASSWORD) throw new Error("Üretimde SEED_PASSWORD zorunlu (varsayılan parola yalnızca geliştirme içindir).");

const TR = (s: string) => new Date(`${s}+03:00`); // sentetik tarihler İstanbul saatiyle

const EVENTS = [
  {
    slug: "game-jam-2027",
    name: "BAUNTEK",
    year: 2027,
    status: "published" as const,
    kind: "Oyun Geliştirme Kampı + Game Jam II",
    tagline: "Kendi oyununu geliştirmek isteyen tüm BAÜN öğrencileri başvurabilir.",
    description: "Eğitim kampı ve ardından 48 saatlik Game Jam. Başvurular açık! (Sentetik örnek metin.)",
    rules: "Takımlar 2–5 kişidir. Tema, yarışma başlangıcında açıklanır. (Sentetik örnek metin.)",
    applicationDeadline: TR("2027-11-24T23:59:00"),
    startsAt: TR("2027-12-20T10:00:00"),
    endsAt: TR("2027-12-22T18:00:00"),
  },
  {
    slug: "game-jam-kamp-2026",
    name: "BAUNTEK Bahar Kampı & Jam",
    year: 2026,
    status: "published" as const,
    kind: "Aktif Kamp + Game Jam",
    tagline: "Eğitim oturumları, takım çalışma alanları, HTML5 oyun teslimi ve jüri değerlendirmesi devam ediyor.",
    description: "Tüm fazları canlı deneyimlemek için oluşturulmuş sentetik aktif etkinlik.",
    rules: "HTML5 paketleri kökte index.html içermelidir. (Sentetik örnek metin.)",
    applicationDeadline: TR("2026-01-05T23:59:00"),
    startsAt: TR("2026-01-15T10:00:00"), // geçmişte: ana sayfa hero'su game-jam-2027'de kalır, kamp/jam aktif olur
    endsAt: TR("2027-06-01T18:00:00"),   // gelecekte: oyun yükleme/kesinleştirme yerel testte açık
  },
  {
    slug: "game-jam-2026",
    name: "BAUNTEK Game Jam I",
    year: 2026,
    status: "archived" as const,
    kind: "Game Jam",
    tagline: "İlk BAUNTEK Game Jam — tamamlanmış arşiv örneği.",
    description: "Arşivlenmiş etkinlik örneği: sabitlenmiş retro tema, ödüllü oyun ve QR doğrulamalı sertifikalar.",
    applicationDeadline: TR("2026-03-01T23:59:00"),
    startsAt: TR("2026-03-14T10:00:00"),
    endsAt: TR("2026-03-16T18:00:00"),
    archivedAt: TR("2026-03-20T12:00:00"),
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
      ["game-jam-2027", "participant"],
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

async function putDiskFile(key: string, data: Buffer) {
  const root = path.resolve(env().UPLOAD_DIR);
  const full = path.join(root, key.slice(0, 2), key);
  const exists = await stat(full).then(() => true, () => false);
  if (exists) return;
  await mkdir(path.dirname(full), { recursive: true, mode: 0o700 });
  await writeFile(full, data, { mode: 0o600 });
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
  await putDiskFile(kHtml, html);
  await putDiskFile(kCss, css);
  await putDiskFile(kJs, js);
  await putDiskFile(manifestKey, Buffer.from(JSON.stringify(manifest), "utf8"));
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
      await putDiskFile(storageKey, SYNTHETIC_PDF);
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
          startsAt: TR("2026-01-16T10:00:00"),
          endsAt: TR("2026-01-16T12:00:00"),
          plannedMinutes: 120,
        },
        {
          eventId: evKamp,
          title: "Oyun Tasarımı, Ses ve Pixel Art Atölyesi",
          description: "Kısıtlı sürede tutarlı görsel dil ve oyun döngüsü oluşturma.",
          location: "BAUNTEK Atölye",
          startsAt: TR("2026-01-17T14:00:00"),
          endsAt: TR("2026-01-17T16:00:00"),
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
        answeredAt: TR("2026-01-16T12:15:00"),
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
        approvedAt: TR("2026-01-18T10:00:00"),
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
    revealAt: TR("2026-01-15T10:00:00"),
    setBy: orgId,
  }).onConflictDoNothing();
  await db().insert(jamDeadlines).values({
    eventId: evKamp,
    submissionDeadline: TR("2027-06-01T18:00:00"),
  }).onConflictDoNothing();
  await db().insert(teamLinks).values({
    teamId: kampTeam!.id,
    githubRepoUrl: "https://github.com/bauntek-demo/yanki-koridoru",
    updatedBy: partId,
  }).onConflictDoNothing();
  const existingTasks = await db().select().from(teamTasks).where(eq(teamTasks.teamId, kampTeam!.id));
  if (existingTasks.length === 0) {
    await db().insert(teamTasks).values([
      { teamId: kampTeam!.id, title: "Temel hareket ve çarpışma mekaniği", status: "done", createdBy: partId },
      { teamId: kampTeam!.id, title: "Piksel karakter animasyonları", status: "doing", createdBy: desId },
      { teamId: kampTeam!.id, title: "HTML5 son paket testi ve ses dengesi", status: "todo", createdBy: prog2Id },
    ]);
  }
  const existingDevlogs = await db().select().from(devlogEntries).where(eq(devlogEntries.teamId, kampTeam!.id));
  if (existingDevlogs.length === 0) {
    await db().insert(devlogEntries).values([
      { teamId: kampTeam!.id, authorId: partId, body: "İlk oynanabilir prototip tamamlandı; yankı hedef toplama döngüsü akıcı çalışıyor." },
      { teamId: kampTeam!.id, authorId: desId, body: "Renk paleti ve HUD görünümü netleştirildi." },
    ]);
  }
  const existingSupport = await db().select().from(supportRequests).where(eq(supportRequests.eventId, evKamp));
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
        answeredAt: TR("2026-01-19T11:00:00"),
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
        votingOpensAt: TR("2026-01-20T09:00:00"),
        votingClosesAt: TR("2027-06-30T23:59:00"),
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
      .set({ status: "locked", lockedAt: TR("2026-01-20T09:00:00"), lockedBy: orgId })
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
        title: "Bahar Kampı & Jam başladı!",
        body: "Eğitim oturumları, QR yoklama, takım çalışma alanı ve HTML5 oyun teslimi panellerinizden aktif olarak erişilebilir.",
        audienceRoles: [],
        publishAt: TR("2026-01-15T10:30:00"),
        status: "sent",
        sentAt: TR("2026-01-15T10:30:00"),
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
    await db().insert(mediaAlbums).values([
      { eventId: evKamp, title: "Açılış & Kamp Kareleri", visibility: "public", createdBy: orgId },
      { eventId: evKamp, title: "Takım Masaları", visibility: "members", createdBy: partId },
    ]);
  }

  const existingSponsors = await db().select().from(sponsorContributions).where(eq(sponsorContributions.eventId, evKamp));
  if (existingSponsors.length === 0) {
    await db().insert(sponsorContributions).values([
      { eventId: evKamp, sponsorName: "Sentetik Teknoloji A.Ş.", kind: "cash", amountKurus: 2500000, description: "Ana etkinlik desteği", status: "received", receivedAt: TR("2026-01-10T10:00:00") },
      { eventId: evKamp, sponsorName: "Kampüs Kahve (Sentetik)", kind: "in_kind", amountKurus: 600000, description: "48 saatlik ikram desteği", status: "received", receivedAt: TR("2026-01-14T10:00:00") },
    ]);
    const [l1] = await db()
      .insert(budgetLines)
      .values([
        { eventId: evKamp, category: "İkram", title: "Kamp ve Jam yiyecek/içecek", type: "expense", plannedKurus: 1200000 },
        { eventId: evKamp, category: "Baskı", title: "Yaka kartı, afiş ve sticker", type: "expense", plannedKurus: 450000 },
      ])
      .returning();
    await db().insert(budgetExpenses).values([
      { eventId: evKamp, lineId: l1!.id, amountKurus: 450000, description: "Açılış günü ikram ve su alımı", createdBy: orgId },
    ]);
    await db().insert(inventoryItems).values([
      { eventId: evKamp, name: "Uzatma prizi (6'lı)", quantity: 15, unitCostKurus: 25000, owner: "BAUNTEK Ekibi" },
      { eventId: evKamp, name: "HDMI kablosu", quantity: 6, unitCostKurus: 18000, owner: "Salon Sorumlusu" },
    ]);
  }

  // 6) ETKİNLİK 3 (game-jam-2026 — Arşiv): sabitlenmiş retro tema, arşiv oyunu, ödül, geçerli & iptal sertifika
  const ev26 = eventId.get("game-jam-2026")!;
  const [ev26Row] = await db().select().from(events).where(eq(events.id, ev26));
  if (!ev26Row?.archivedThemeVersionId) {
    await db()
      .insert(eventThemes)
      .values({ eventId: ev26, palette: "retro", font: "pixel", homeLayout: "classic" })
      .onConflictDoNothing();
    const [tv] = await db()
      .insert(eventThemeVersions)
      .values({ eventId: ev26, palette: "retro", font: "pixel", homeLayout: "classic", createdBy: orgId })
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
        description: "BAUNTEK Game Jam I birincisi — arşivde hâlâ tarayıcıda oynanabilir retro mini oyun.",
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
          eventName: "BAUNTEK Game Jam I",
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
          eventName: "BAUNTEK Game Jam I",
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
