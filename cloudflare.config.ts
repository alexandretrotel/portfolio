import { defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "portfolio",
    compatibilityDate: "2026-08-01",
    workersDev: false,
    previewUrls: false,
    placement: {
      mode: "smart",
    },
    observability: {
      enabled: true,
      issues: {
        enabled: true,
      },
      logs: {
        enabled: true,
        invocationLogs: true,
      },
      traces: {
        enabled: true,
      },
    },
    assets: {
      htmlHandling: "drop-trailing-slash",
      notFoundHandling: "404-page",
    },
    domains: ["www.alexandretrotel.org", "alexandretrotel.org"],
  },
});
