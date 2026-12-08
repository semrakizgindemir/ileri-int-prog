import { hash, verify } from "@node-rs/argon2";

// argon2id, OWASP Password Storage Cheat Sheet'in önerdiği en düşük parametreler (19 MiB, t=2, p=1).
const OPTS = { memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;

export const hashPassword = (password: string) => hash(password, OPTS);

export async function verifyPassword(passwordHash: string, password: string): Promise<boolean> {
  try {
    return await verify(passwordHash, password);
  } catch {
    return false; // bozuk özet = doğrulanamadı
  }
}

// Kullanıcı yokken de aynı maliyette doğrulama yapılır: yanıt süresinden hesap varlığı anlaşılmasın.
let dummy: Promise<string> | undefined;
export async function burnVerificationTime(password: string): Promise<void> {
  dummy ??= hashPassword("timing-equalizer-password");
  await verifyPassword(await dummy, password);
}
