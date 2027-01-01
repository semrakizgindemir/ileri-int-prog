"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { toPublicError } from "@/lib/errors";
import { logError } from "@/lib/log";
import { enqueueEmail, processOutbox } from "../notifications/service";
import { clearSessionCookie, getCurrentUser, getSessionToken, requestContext, requireUser, setSessionCookie } from "./context";
import { demoLogin } from "./demo";
import { safeNext } from "./redirect";
import { registerStudent, assignMemberByEmail, changePassword, createUserByAdmin, removeMember, resendActivationByAdmin, setUserActive, completeWithToken, login, logout, requestPasswordReset, updateProfile } from "./service";

export type FormState = { error?: string; ok?: string };

// Server Action'lar Next tarafından Origin/Host karşılaştırmasıyla CSRF'e karşı korunur; çerez ayrıca SameSite=Lax.
export async function loginAction(_prev: FormState, formData: FormData): Promise<FormState> {
  try {
    const session = await login({ email: formData.get("email"), password: formData.get("password") }, await requestContext());
    await setSessionCookie(session.token, session.expiresAt);
  } catch (e) {
    const { status, message } = toPublicError(e);
    if (status === 500) logError("login failed", e, { module: "identity" }); // ayrıntı yalnızca sunucu logunda
    return { error: message };
  }
  redirect(safeNext(formData.get("next")));
}

/** "Siteyi gez": düğmenin değeri `hesap|adres`. Hesap sunucudaki listeden doğrulanır, adres yalnızca site içi olabilir. */
export async function demoLoginAction(formData: FormData): Promise<void> {
  const [account, to] = String(formData.get("git") ?? "").split("|");
  const session = await demoLogin(account ?? "", await getSessionToken(), await requestContext());
  await setSessionCookie(session.token, session.expiresAt);
  redirect(safeNext(to));
}

export async function logoutAction() {
  const current = await getCurrentUser();
  await logout(await getSessionToken(), current?.user.id);
  await clearSessionCookie();
  redirect("/giris");
}

function fail(e: unknown): FormState {
  const { status, message } = toPublicError(e);
  if (status === 500) logError("action failed", e, { module: "identity" }); // ayrıntı yalnızca sunucu logunda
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

/** Kayda gelirken istenen sayfa (ör. başvuru formu) e-posta ve giriş boyunca taşınır; yoksa boş döner. */
const nextQuery = (v: unknown, sep: "?" | "&") => { const to = safeNext(v); return to === "/panel" ? "" : `${sep}next=${encodeURIComponent(to)}`; };

async function setPassword(purpose: "activation" | "password_reset", formData: FormData): Promise<FormState> {
  const password = String(formData.get("password") ?? "");
  if (password !== String(formData.get("confirm") ?? "")) return { error: "Parolalar eşleşmiyor." };
  try {
    await completeWithToken(purpose, formData.get("token"), password);
  } catch (e) {
    return fail(e);
  }
  redirect(`/giris?ok=parola${nextQuery(formData.get("next"), "&")}`);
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

// ---------------------------------------------------------------- yönetim (yetki servis katmanında denetlenir)
export async function createUserAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  try {
    const user = await createUserByAdmin(actor, { email: String(formData.get("email") ?? ""), fullName: String(formData.get("fullName") ?? "") });
    await enqueueEmail({ to: user.email, template: "activation", payload: { userId: user.id } });
    after(() => processOutbox());
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/panel/yonetim/kullanicilar");
  return { ok: "Hesap açıldı; aktivasyon bağlantısı e-postayla gönderiliyor." };
}

export async function setActiveAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const active = formData.get("active") === "1";
  try {
    await setUserActive(actor, String(formData.get("userId") ?? ""), active);
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/panel/yonetim/kullanicilar");
  return { ok: active ? "Kullanıcı etkinleştirildi." : "Kullanıcı pasifleştirildi." };
}

export async function resendActivationAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  try {
    const u = await resendActivationByAdmin(actor, String(formData.get("userId") ?? ""));
    await enqueueEmail({ to: u.email, template: "activation", payload: { userId: u.id } });
    after(() => processOutbox());
    return { ok: `${u.email} adresine yeni aktivasyon bağlantısı kuyruğa alındı.` };
  } catch (e) {
    return fail(e);
  }
}

export async function assignMemberAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  const eventId = String(formData.get("eventId") ?? "");
  try {
    const m = await assignMemberByEmail(actor, { email: String(formData.get("email") ?? ""), eventId, role: String(formData.get("role") ?? "") as never });
    if (!m) return { ok: "Bu kişi bu rolde zaten atanmış." };
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/panel/etkinlik/[slug]/uyeler", "page");
  return { ok: "Rol atandı." };
}

export async function removeMemberAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { actor } = await requireUser();
  try {
    await removeMember(actor, String(formData.get("membershipId") ?? ""));
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/panel/etkinlik/[slug]/uyeler", "page");
  return { ok: "Rol kaldırıldı." };
}

/** Hesap var da olsa yok da olsa AYNI yanıt (yalnızca alan adı kuralı ve hız sınırı farklı yanıt verir). */
export async function registerAction(_prev: FormState, formData: FormData): Promise<FormState> {
  try {
    const found = await registerStudent({ email: String(formData.get("email") ?? ""), fullName: String(formData.get("fullName") ?? "") }, await requestContext());
    if (found) {
      await enqueueEmail({ to: found.user.email, template: "activation", payload: { userId: found.user.id, next: nextQuery(formData.get("next"), "?") } });
      after(() => processOutbox());
    }
  } catch (e) {
    return fail(e);
  }
  return { ok: "BAÜN e-posta adresine bir etkinleştirme bağlantısı gönderdik. Gelen kutunu kontrol et; bağlantıyla parolanı belirleyip hesabını etkinleştir." };
}
