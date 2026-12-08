"use server";

import { redirect } from "next/navigation";
import { toPublicError } from "@/lib/errors";
import { clearSessionCookie, getCurrentUser, getSessionToken, requestContext, setSessionCookie } from "./context";
import { safeNext } from "./redirect";
import { login, logout } from "./service";

export type FormState = { error?: string };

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
