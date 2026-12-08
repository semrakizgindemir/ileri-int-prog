import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { applications, departments, faculties } from "./schema";

export type Executor = Pick<ReturnType<typeof db>, "select" | "insert" | "update" | "delete">;
export type ApplicationRow = typeof applications.$inferSelect;
export type ApplicationValues = Omit<typeof applications.$inferInsert, "id" | "eventId" | "userId" | "status" | "studentStatus" | "createdAt" | "updatedAt">;

export const findMine = async (eventId: string, userId: string, x: Executor = db()) =>
  (await x.select().from(applications).where(and(eq(applications.eventId, eventId), eq(applications.userId, userId))).limit(1))[0];
export const insert = async (v: ApplicationValues & { eventId: string; userId: string }, x: Executor = db()) => (await x.insert(applications).values(v).returning())[0]!;
export const update = async (id: string, v: ApplicationValues, resetStudentStatus: boolean, x: Executor = db()) =>
  (await x.update(applications).set({ ...v, ...(resetStudentStatus ? { studentStatus: "pending" } : {}), updatedAt: new Date() }).where(eq(applications.id, id)).returning())[0];

export const referencedTranscriptIds = async (fileIds: string[], x: Executor = db()) => {
  if (fileIds.length === 0) return new Set<string>();
  const rows = await x.select({ id: applications.transcriptFileId }).from(applications).where(inArray(applications.transcriptFileId, fileIds));
  return new Set(rows.map((r) => r.id));
};

export const listFaculties = () => db().select().from(faculties).orderBy(asc(faculties.sortOrder), asc(faculties.name));
export const listDepartments = () => db().select().from(departments).orderBy(asc(departments.sortOrder), asc(departments.name));
export const findFaculty = async (id: string, x: Executor = db()) => (await x.select().from(faculties).where(eq(faculties.id, id)).limit(1))[0];
export const findDepartment = async (id: string, x: Executor = db()) => (await x.select().from(departments).where(eq(departments.id, id)).limit(1))[0];
export const insertFaculty = async (v: { name: string; sortOrder: number }, x: Executor = db()) => (await x.insert(faculties).values(v).returning())[0]!;
export const deleteFaculty = async (id: string, x: Executor = db()) => (await x.delete(faculties).where(eq(faculties.id, id)).returning())[0];
export const insertDepartment = async (v: { facultyId: string; name: string; sortOrder: number }, x: Executor = db()) => (await x.insert(departments).values(v).returning())[0]!;
export const deleteDepartment = async (id: string, x: Executor = db()) => (await x.delete(departments).where(eq(departments.id, id)).returning())[0];
