/** Yalnızca site içi göreli yola yönlendirir (open redirect engeli): "//evil.com", "/\\evil.com", "https://…" reddedilir. */
export function safeNext(next: unknown): string {
  return typeof next === "string" && /^\/(?![/\\])/.test(next) ? next : "/panel";
}
