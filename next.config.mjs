import { cpSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const pdfjsDist = dirname(require.resolve("pdfjs-dist/package.json"));
const publicPdfjs = join(dirname(fileURLToPath(import.meta.url)), "public", "pdfjs");
mkdirSync(publicPdfjs, { recursive: true });
cpSync(join(pdfjsDist, "build", "pdf.worker.min.mjs"), join(publicPdfjs, "pdf.worker.min.mjs"));
cpSync(join(pdfjsDist, "cmaps"), join(publicPdfjs, "cmaps"), { recursive: true });
cpSync(join(pdfjsDist, "standard_fonts"), join(publicPdfjs, "standard_fonts"), {
  recursive: true,
});

/** @type {import('next').NextConfig} */

// Exact ngrok hostname required — wildcards alone may not match on Next 14.2.
// Update NGROK_FE_HOST in .env.local when your frontend tunnel URL changes.
const ngrokFeHost = process.env.NGROK_FE_HOST?.trim();

const nextConfig = {
  webpack: (config) => {
    config.resolve.alias.canvas = false;
    config.resolve.alias.encoding = false;
    return config;
  },
  allowedDevOrigins: [
    ...(ngrokFeHost ? [ngrokFeHost] : []),
    ...(process.env.DEV_ALLOWED_ORIGINS?.split(",").map((s) => s.trim()).filter(Boolean) ??
      []),
    "*.ngrok-free.app",
    "*.ngrok-free.dev",
    "*.ngrok.io",
  ],
};

export default nextConfig;
