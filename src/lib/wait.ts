/** Yazma sınırına takılan istekte sunucunun gönderdiği işaret ("BEKLE;12"). Değilse null. */
export function waitMessage(e: unknown): string | null {
  const sec = /^BEKLE;(\d+)$/.exec(String((e as { digest?: unknown } | null)?.digest ?? ""))?.[1];
  return sec ? `Çok hızlı gidiyorsun. ${sec} saniye sonra tekrar dene.` : null;
}
