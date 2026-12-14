// Keep the Ubuntu and Pages publishers independent of Node.
import { mkdirSync, readFileSync, writeFileSync, cpSync } from "node:fs";
const root = new URL("../site/preview/", import.meta.url);
const html = readFileSync("dist/index.html", "utf8");
if (!html.includes("./assets/")) throw Error("Expected a relative Vite build");
mkdirSync("dist/components", { recursive: true });
writeFileSync(
  "dist/components/index.html",
  html.replace("<head>", '<head><base href="../">'),
);
cpSync("dist", root, { recursive: true });
