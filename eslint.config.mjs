import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "public/vendor/**",
    // prototype/ — история проекта, не линтуем и не меняем
    "prototype/**",
    "data/**",
    // прототипы дизайна и набор скилла design-taste-frontend — чужой код, не линтуем
    "public/home/**",
    "public/variants/**",
    ".claude/**",
  ]),
]);

export default eslintConfig;
