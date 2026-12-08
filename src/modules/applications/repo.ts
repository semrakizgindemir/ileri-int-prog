import { and, asc, eq } from "drizzle-orm";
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

export const listFaculties = () => db().select().from(faculties).orderBy(asc(faculties.sortOrder), asc(faculties.name));
export const listDepartments = () => db().select().from(departments).orderBy(asc(departments.sortOrder), asc(departments.name));
export const findDepartment = async (id: string) => (await db().select().from(departments).where(eq(departments.id, id)).limit(1))[0];
