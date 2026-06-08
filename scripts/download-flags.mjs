import { mkdirSync, readFileSync, writeFileSync, existsSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = readFileSync(join(root, "src/lib/club-countries.ts"), "utf8");
const codes = [
  ...new Set([...src.matchAll(/: "([A-Z]{2})"/g)].map((m) => m[1])),
].sort();

const outDir = join(root, "public/flags");
mkdirSync(outDir, { recursive: true });

let ok = 0;
let fail = 0;

for (const code of codes) {
  const file = join(outDir, `${code.toLowerCase()}.webp`);
  if (existsSync(file)) {
    ok++;
    continue;
  }

  const url = `https://flagcdn.com/w80/${code.toLowerCase()}.webp`;
  const res = await fetch(url);
  if (!res.ok) {
    console.error(`FAIL ${code}: ${res.status}`);
    fail++;
    continue;
  }
  const buf = Buffer.from(await res.arrayBuffer());
  writeFileSync(file, buf);
  console.log(`OK ${code}`);
  ok++;
}

console.log(`Done: ${ok} ok, ${fail} failed, ${codes.length} total`);
