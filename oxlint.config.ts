import { defineConfig } from "oxlint";
import astro from "ultracite/oxlint/astro";
import core from "ultracite/oxlint/core";

export default defineConfig({
  env: core.env,
  extends: [core, astro],
  ignorePatterns: core.ignorePatterns,
  overrides: [
    { files: ["**/*.astro"], rules: { "unicorn/filename-case": "off" } },
    {
      files: ["tests/**/*.ts"],
      rules: {
        "prefer-named-capture-group": "off",
        "typescript/no-floating-promises": "off",
      },
    },
  ],
  options: { typeAware: true, typeCheck: true },
});
