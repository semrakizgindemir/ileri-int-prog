import { defineConfig } from "vitest/config";
import { existsSync } from "node:fs";
import path from "node:path";

// Yerelde .env okunur; ortamda zaten tanımlı değişkenlerin (CI) üzerine yazılmaz.
if (existsSync(".env")) process.loadEnvFile(".env");

const alias = { "@": path.resolve(__dirname, "src"), "server-only": path.resolve(__dirname, "tests/stubs/server-only.ts") };

export default defineConfig({
  resolve: { alias },
  test: {
    fileParallelism: false, // entegrasyon dosyaları aynı test veritabanını paylaşır
    projects: [
      { extends: true, test: { name: "unit", environment: "node", include: ["src/**/*.test.ts"] } },
      {
        extends: true,
        test: {
          name: "integration",
          environment: "node",
          include: ["tests/integration/**/*.test.ts"],
          globalSetup: ["tests/integration/global-setup.ts"],
          setupFiles: ["tests/integration/setup.ts"],
        },
      },
    ],
  },
});
