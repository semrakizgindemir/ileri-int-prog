/**
 * Kendi sunucusunda (yerel / VPS) cron yerine süreç içi zamanlayıcı: dakikada bir planlı işler.
 * Vercel'de süreç kalıcı olmadığı için çalışmaz; orada cron uçları çağrılır. `SCHEDULER=off` ile kapatılır.
 */
export async function register() {
  // Koşul bu biçimde kalmalı: Next, edge derlemesinden Node'a özgü içe aktarmayı ancak böyle ayıklar.
  if (process.env.NEXT_RUNTIME === "nodejs" && !process.env.VERCEL && process.env.SCHEDULER !== "off") {
    const { startScheduler } = await import("./scheduler");
    startScheduler();
  }
}
