// Ana sayfa bileşenlerinin aldığı, DB'den türetilmiş görünüm verisi.
export type LandingEvent = {
  slug: string;
  name: string;
  kind: string | null;
  tagline: string | null;
  deadlineLabel: string | null; // "24 Kasım"
  startsAtIso: string | null;
};
export type LandingStats = { events: number; participants: number; instructors: number };
export type LandingArchiveItem = { slug: string; year: number; name: string; tagline: string | null; hue: number };
