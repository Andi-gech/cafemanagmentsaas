import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const apiDir = path.resolve(__dirname, "../app/api");

function getFiles(dir, files = []) {
  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, item.name);
    if (item.isDirectory()) {
      getFiles(full, files);
    } else if (item.name === "route.ts" || item.name === "route.js") {
      files.push(full);
    }
  }
  return files;
}

const routes = getFiles(apiDir);
console.log(`Found ${routes.length} total API route files.`);

let wrappedCount = 0;
let skippedCount = 0;

for (const filePath of routes) {
  let content = fs.readFileSync(filePath, "utf8");

  if (content.includes("withApiLogging")) {
    skippedCount++;
    continue;
  }

  const methods = [];
  const regex = /export\s+async\s+function\s+(GET|POST|PUT|PATCH|DELETE)\b/g;
  let match;
  while ((match = regex.exec(content)) !== null) {
    methods.push(match[1]);
  }

  if (methods.length === 0) {
    console.log(`[SKIP] No standard HTTP exports in: ${path.relative(apiDir, filePath)}`);
    skippedCount++;
    continue;
  }

  // 1. Add import at top
  let newContent = 'import { withApiLogging } from "@/lib/api-logger";\n' + content;

  // 2. Rename export async function METHOD to async function _METHOD
  newContent = newContent.replace(
    /export\s+async\s+function\s+(GET|POST|PUT|PATCH|DELETE)\b/g,
    "async function _$1"
  );

  // 3. Append exports at the bottom
  const exportLines = methods
    .map((m) => `export const ${m} = withApiLogging(_${m});`)
    .join("\n");

  newContent = newContent.trimEnd() + "\n\n" + exportLines + "\n";

  fs.writeFileSync(filePath, newContent, "utf8");
  wrappedCount++;
  console.log(`[WRAPPED] ${path.relative(apiDir, filePath)}: [${methods.join(", ")}]`);
}

console.log(`\nCompleted: ${wrappedCount} route files wrapped with withApiLogging. ${skippedCount} skipped.`);
