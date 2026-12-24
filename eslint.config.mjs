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
    // Generated TypeScript lib definitions copied by scripts/copy-ts-lib.mjs
    "public/ts-lib/**",
    // Go toolchain files built by scripts/build-go-runner.mjs
    "public/runner/go*/**",
  ]),
]);

export default eslintConfig;
