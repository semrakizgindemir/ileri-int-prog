/** İş kurallarında Date.now() yerine bu kullanılır; testlerde sahte saat enjekte edilir (süre dolumu, son tarih, QR). */
export interface Clock { now(): Date }
export const systemClock: Clock = { now: () => new Date() };
