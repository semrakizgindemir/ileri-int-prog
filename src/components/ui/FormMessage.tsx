"use client";

import { CircleAlert, CircleCheck } from "lucide-react";
import { useModal } from "./Modal";

/** Form sonucu: hata (role=alert) veya başarı (role=status). Modal içinde başarı bildirim olarak gösterildiği için burada tekrarlanmaz. */
export default function FormMessage({ error, ok }: { error?: string; ok?: string }) {
  const modal = useModal();
  if (error) return <p role="alert" className="notice notice-danger"><CircleAlert aria-hidden /><span>{error}</span></p>;
  if (ok && !modal) return <p role="status" className="notice notice-ok"><CircleCheck aria-hidden /><span>{ok}</span></p>;
  return null;
}
