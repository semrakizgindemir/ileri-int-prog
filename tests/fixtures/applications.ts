import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { departments, faculties } from "@/modules/applications/schema";
import { events } from "@/modules/events/schema";
import { eventStages } from "@/modules/events/schema";
import { storeUpload } from "@/modules/files/service";
import { actorOf, FakeClock } from "./identity";
import { MemoryStorage, pdf } from "./files";

/** Test saati: başvuru penceresinin ORTASI. Başvuru 2027-05-01'de açılır, 2027-07-01'de kapanır. */
export const clockMid = () => new FakeClock(new Date("2027-06-01T09:00:00Z"));

export async function makeOpenEvent(slug = "jam") {
  const [e] = await db().insert(events).values({
    slug, name: "Test Jam", year: 2027, status: "published",
    applicationDeadline: new Date("2027-07-01T20:59:00Z"), startsAt: new Date("2027-08-01T07:00:00Z"),
  }).returning();
  await db().insert(eventStages).values({ eventId: e!.id, kind: "application", startsAt: new Date("2027-05-01T00:00:00Z"), endsAt: new Date("2027-07-01T20:59:00Z") });
  return e!;
}

export async function makeFaculty() {
  const [f] = await db().insert(faculties).values({ name: "Test Mühendislik Fakültesi" }).returning();
  const [d] = await db().insert(departments).values({ facultyId: f!.id, name: "Test Bilgisayar Mühendisliği" }).returning();
  const [other] = await db().insert(faculties).values({ name: "Test Fen-Edebiyat Fakültesi" }).returning();
  const [d2] = await db().insert(departments).values({ facultyId: other!.id, name: "Test Matematik" }).returning();
  return { faculty: f!, department: d!, otherFaculty: other!, otherDepartment: d2! };
}

export const unpublish = (eventId: string) => db().update(events).set({ status: "draft" }).where(eq(events.id, eventId));

/** Kullanıcı adına sentetik bir transkript yükler (bellek deposu) ve dosya kimliğini döndürür. */
export async function uploadFor(userId: string, eventId: string, storage: MemoryStorage, data = pdf()) {
  const name = data[0] === 0x89 ? "transkript.png" : "transkript.pdf";
  const f = await storeUpload(await actorOf(userId), { purpose: "transcript", eventId, data, name, allowed: ["pdf", "png", "jpeg"], maxBytes: 10 * 1024 * 1024 }, storage);
  return f.id;
}

export function formFor(ids: { facultyId: string; departmentId: string; transcriptFileId: string }, over: Record<string, unknown> = {}) {
  return {
    fullName: "Test Öğrenci", studentNo: "20240001", phone: "0555 000 00 00", grade: "2", gpa: "3,25", category: "programmer",
    githubUsername: "", portfolioUrl: "", experience: "", technologies: "", motivation: "", ...ids, ...over,
  };
}
