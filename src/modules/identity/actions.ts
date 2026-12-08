"use server";

import { after } from "next/server";
import { redirect } from "next/navigation";
import { toPublicError } from "@/lib/errors";
import { enqueueEmail, processOutbox } from "../notifications/service";
import { clearSessionCookie, getCurrentUser, getSessionToken, requestContext, requireUser, setSessionCookie } from "./context";
import { safeNext } from "./redirect";
import { changePassword, completeWithToken, login, logout, requestPasswordReset, updateProfile } from "./service";

export type FormState = { error?: string; ok?: string };

// Server Action'lar Next tarafından Origin/Host karşılaştırmasıyla CSRF'e karşı korunur; çerez ayrıca SameSite=Lax.
export async function loginAction(_prev: FormState, formData: FormData): Promise<FormState> {
  try {
    const session = await login({ email: formData.get("email"), password: formData.get("password") }, await requestContext());
    await setSessionCookie(session.token, session.expiresAt);
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) console.error("login failed", e); // ayrıntı yalnızca sunucu logunda
    return { error: message };
  }
  redirect(safeNext(formData.get("next")));
}

export async function logoutAction() {
  const current = await getCurrentUser();
  await logout(await getSessionToken(), current?.user.id);
  await clearSessionCookie();
  redirect("/giris");
}

function fail(e: unknown): FormState {
  const { status, message } = toPublicError(e);
  if (status === 500) console.error("action failed", e); // ayrıntı yalnızca sunucu logunda
  return { error: message };
}

/** Hesap var da olsa yok da olsa AYNI yanıt döner (hesap sızıntısı yok). */
export async function requestResetAction(_prev: FormState, formData: FormData): Promise<FormState> {
  try {
    const found = await requestPasswordReset(String(formData.get("email") ?? ""), await requestContext());
    if (found) {
      await enqueueEmail({ to: found.user.email, template: "password_reset", payload: { userId: found.user.id } });
      after(() => processOutbox()); // yanıtı bekletmeden gönder; başarısız olursa zamanlayıcı yeniden dener
    }
  } catch (e) {
    return fail(e);
  }
  return { ok: "Bu e-posta ile kayıtlı bir hesap varsa, parola sıfırlama bağlantısı gönderildi." };
}

async function setPassword(purpose: "activation" | "password_reset", formData: FormData): Promise<FormState> {
  const password = String(formData.get("password") ?? "");
  if (password !== String(formData.get("confirm") ?? "")) return { error: "Parolalar eşleşmiyor." };
  try {
    await completeWithToken(purpose, formData.get("token"), password);
  } catch (e) {
    return fail(e);
  }
  redirect("/giris?ok=parola");
}
export const activateAction = async (_p: FormState, f: FormData) => setPassword("activation", f);
export const resetPasswordAction = async (_p: FormState, f: FormData) => setPassword("password_reset", f);

export async function changePasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { actor, sessionId } = await requireUser();
  const next = String(formData.get("password") ?? "");
  if (next !== String(formData.get("confirm") ?? "")) return { error: "Parolalar eşleşmiyor." };
  try {
    await changePassword(actor, { sessionId }, String(formData.get("current") ?? ""), next);
  } catch (e) {
    return fail(e);
  }
  return { ok: "Parolan güncellendi. Diğer cihazlardaki oturumların kapatıldı." };
}

export async function updateProfileAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  try {
    await updateProfile(actor, actor.userId, { fullName: formData.get("fullName"), phone: formData.get("phone") || undefined });
  } catch (e) {
    return fail(e);
  }
  return { ok: "Profilin güncellendi." };
}
