import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { toCsv } from "@/lib/csv";
import { db } from "@/lib/db";
import { renderPdf } from "@/lib/pdf";
import { notFound } from "@/lib/errors";
import { admissionOffers } from "../admissions/schema";
import { applications, faculties } from "../applications/schema";
import { recordAudit } from "../audit/service";
import { certificates } from "../certificates/schema";
import { events } from "../events/schema";
import { can, type Actor } from "../identity/authorization";
import { eventMemberships } from "../identity/schema";
import { emailOutbox } from "../notifications/schema";
import { games } from "../submissions/schema";
import { teams } from "../teams/schema";

export type EventReportSummary = {
  eventId: string;
  eventName: string;
  year: number;
  funnel: {
    applications: number;
    verifiedStudents: number;
    accepted: number;
    confirmedParticipants: number;
    teams: number;
    submittedGames: number;
    publishedGames: number;
    validCertificates: number;
  };
  byCategory: { programmer: number; designer: number };
  byFaculty: Array<{ facultyName: string; count: number }>;
  outbox: { sent: number; failed: number; pending: number };
};

/** Etkinlik yönetim paneli ve istatistik raporu (PDF 19 — kişisel veri içermez, yalnızca toplu sayılar). */
export async function getEventReport(actor: Actor, eventId: string): Promise<EventReportSummary> {
  if (!can(actor, "report.read", { eventId })) throw notFound();
  const [ev] = await db().select({ id: events.id, name: events.name, year: events.year }).from(events).where(eq(events.id, eventId)).limit(1);
  if (!ev) throw notFound();

  const [appRows, facRows, offerConfirmed, partRows, teamRows, gameRows, certRows, mailRows] = await Promise.all([
    db().select({ status: applications.status, studentStatus: applications.studentStatus, category: applications.category }).from(applications).where(eq(applications.eventId, eventId)),
    db()
      .select({ facultyName: faculties.name, n: sql<string>`count(*)` })
      .from(applications)
      .innerJoin(faculties, eq(applications.facultyId, faculties.id))
      .where(eq(applications.eventId, eventId))
      .groupBy(faculties.name),
    db().select({ n: sql<string>`count(*)` }).from(admissionOffers).where(and(eq(admissionOffers.eventId, eventId), eq(admissionOffers.status, "confirmed"))),
    db().select({ n: sql<string>`count(*)` }).from(eventMemberships).where(and(eq(eventMemberships.eventId, eventId), eq(eventMemberships.role, "participant"))),
    db().select({ n: sql<string>`count(*)` }).from(teams).where(eq(teams.eventId, eventId)),
    db().select({ status: games.status, finalVersionId: games.finalVersionId }).from(games).where(eq(games.eventId, eventId)),
    db().select({ n: sql<string>`count(*)` }).from(certificates).where(and(eq(certificates.eventId, eventId), eq(certificates.status, "valid"))),
    db().select({ status: emailOutbox.status, n: sql<string>`count(*)` }).from(emailOutbox).groupBy(emailOutbox.status),
  ]);

  const mailMap = new Map(mailRows.map((m) => [m.status, Number(m.n)]));
  return {
    eventId: ev.id,
    eventName: ev.name,
    year: ev.year,
    funnel: {
      applications: appRows.length,
      verifiedStudents: appRows.filter((a) => a.studentStatus === "verified").length,
      accepted: appRows.filter((a) => a.status === "accepted").length,
      confirmedParticipants: Math.max(Number(offerConfirmed[0]?.n ?? 0), Number(partRows[0]?.n ?? 0)),
      teams: Number(teamRows[0]?.n ?? 0),
      submittedGames: gameRows.filter((g) => g.finalVersionId !== null).length,
      publishedGames: gameRows.filter((g) => g.status === "published").length,
      validCertificates: Number(certRows[0]?.n ?? 0),
    },
    byCategory: {
      programmer: appRows.filter((a) => a.category === "programmer").length,
      designer: appRows.filter((a) => a.category === "designer").length,
    },
    byFaculty: facRows.map((f) => ({ facultyName: f.facultyName, count: Number(f.n) })),
    outbox: {
      sent: mailMap.get("sent") ?? 0,
      failed: mailMap.get("failed") ?? 0,
      pending: (mailMap.get("pending") ?? 0) + (mailMap.get("sending") ?? 0),
    },
  };
}

/** Yıllar arası etkinlik karşılaştırması (PDF 19). */
export async function compareEventReports(actor: Actor, eventIds: string[]): Promise<EventReportSummary[]> {
  const unique = [...new Set(eventIds)].slice(0, 5);
  return Promise.all(unique.map((id) => getEventReport(actor, id)));
}

const METRICS = [
  ["Başvuru", "applications"], ["Doğrulanan Öğrenci", "verifiedStudents"], ["Kabul Edilen", "accepted"], ["Onaylı Katılımcı", "confirmedParticipants"],
  ["Takım", "teams"], ["Kesinleşen Oyun", "submittedGames"], ["Yayınlanan Oyun", "publishedGames"], ["Geçerli Sertifika", "validCertificates"],
] as const;

/** Aynı özetin PDF hali (PDF 19). */
export async function exportEventReportPdf(actor: Actor, eventId: string): Promise<Buffer> {
  const r = await getEventReport(actor, eventId);
  await recordAudit({ actorUserId: actor.userId, action: "report.export", resourceType: "event", resourceId: eventId, eventId, metadata: { format: "pdf" } });
  return renderPdf([
    { text: `${r.eventName} (${r.year}) - Etkinlik Raporu`, size: 18 },
    ...METRICS.map(([label, key], i) => ({ text: `${label}: ${r.funnel[key]}`, gap: i === 0 ? 30 : undefined })),
    { text: "Kategoriye göre başvuru", size: 13, gap: 28 },
    { text: `Programcı: ${r.byCategory.programmer}` },
    { text: `Tasarımcı: ${r.byCategory.designer}` },
    { text: "Fakülteye göre başvuru", size: 13, gap: 28 },
    ...r.byFaculty.map((f) => ({ text: `${f.facultyName}: ${f.count}` })),
  ]);
}

/** Kişisel verisiz toplu özet CSV dışa aktarımı (denetimli). */
export async function exportEventReportCsv(actor: Actor, eventId: string): Promise<string> {
  const r = await getEventReport(actor, eventId);
  await recordAudit({ actorUserId: actor.userId, action: "report.export", resourceType: "event", resourceId: eventId, eventId });
  return toCsv(
    METRICS.map(([metric, key]) => ({ metric, value: r.funnel[key] })),
    [
      { header: "Metrik", value: (x) => x.metric },
      { header: "Değer", value: (x) => x.value },
    ],
  );
}
