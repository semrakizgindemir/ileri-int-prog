"use client";

import { MailCheck } from "lucide-react";
import { useState } from "react";
import Field from "@/components/ui/Field";
import FormMessage from "@/components/ui/FormMessage";
import { useKeepForm } from "@/components/ui/useKeepForm";
import { registerAction } from "../actions";

export default function RegisterForm({ next }: { next?: string }) {
  const [round, setRound] = useState(0);
  return <Round key={round} next={next} again={() => setRound((n) => n + 1)} />;
}

function Round({ next, again }: { next?: string; again: () => void }) {
  const [state, onSubmit, pending] = useKeepForm(registerAction);
  const [email, setEmail] = useState("");

  // Kayıttan sonra form durmasın: sıradaki adım e-postada, ekran yalnızca onu söyler.
  if (state.ok) {
    return (
      <div role="status" className="space-y-4">
        <p className="flex items-center gap-3 text-lg font-semibold"><MailCheck aria-hidden className="size-6 shrink-0" />E-postana bak</p>
        <p><strong className="font-semibold break-all">{email}</strong> adresine etkinleştirme bağlantısı gönderdik. Bağlantıya bas, parolanı belirle; {next ? "giriş yapınca kaldığın sayfaya döneceksin" : "sonra giriş yapabilirsin"}.</p>
        <p className="hint">Birkaç dakikada gelmezse gereksiz kutusuna bak. Bu adresle hesabın zaten varsa yeni bağlantı gelmez, giriş yap ya da parolanı sıfırla.</p>
        <button type="button" onClick={again} className="btn">Adresi düzelt</button>
      </div>
    );
  }
  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      {next && <input type="hidden" name="next" value={next} />}
      <Field id="fullName" name="fullName" label="Ad soyad" autoComplete="name" required autoFocus />
      <Field id="email" name="email" type="email" label="BAÜN e-posta adresi" autoComplete="username" required onChange={(e) => setEmail(e.target.value)} />
      <FormMessage {...state} />
      <button type="submit" disabled={pending} className="btn btn-primary w-full">
        {pending ? "Gönderiliyor…" : "Kayıt ol"}
      </button>
    </form>
  );
}
