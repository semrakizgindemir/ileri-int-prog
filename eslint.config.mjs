import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

const config = [
  ...nextCoreWebVitals,
  ...nextTypescript,
  {
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      // PII'siz yapılandırılmış loglama zorunluluğu: `src/lib/log.ts` kullanın.
      "no-console": "error",
    },
  },
  { ignores: [".next/**", "node_modules/**", "next-env.d.ts", "design-lab/**"] },
];

export default config;
