/**
 * Mobile responsiveness guardrails for the Mugogo Engine frontend.
 *
 * Run with: npm run check:mobile
 * This also runs automatically before `npm run build` (prebuild) so mobile
 * regressions fail fast before a deploy.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const failures = [];

const read = (relPath) => readFileSync(join(root, relPath), "utf8");

function walk(dir, exts) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walk(full, exts));
    else if (exts.some((ext) => entry.endsWith(ext))) out.push(full);
  }
  return out;
}

// 1. Explicit viewport metadata (prevents desktop-width rendering on phones).
const layout = read("src/app/layout.tsx");
if (!/export const viewport\b/.test(layout)) {
  failures.push("src/app/layout.tsx: missing `export const viewport` metadata.");
}
if (!/width:\s*["']device-width["']/.test(layout)) {
  failures.push("src/app/layout.tsx: viewport must set width: 'device-width'.");
}
if (!/initialScale:\s*1\b/.test(layout)) {
  failures.push("src/app/layout.tsx: viewport must set initialScale: 1.");
}

// 2. Mobile shell CSS: off-canvas sidebar, topbar, overlay, zero content margin.
const css = read("src/app/globals.css");
const mediaStart = css.search(/@media\s*\(max-width:\s*1023px\)/);
const mobileCss = mediaStart >= 0 ? css.slice(mediaStart) : "";
if (mediaStart < 0) {
  failures.push("src/app/globals.css: missing @media (max-width: 1023px) mobile shell.");
} else {
  if (!/\.sidebar\s*\{[^}]*transform:\s*translateX\(-100%\)/.test(mobileCss)) {
    failures.push("src/app/globals.css: mobile .sidebar must be off-canvas (translateX(-100%)).");
  }
  if (!/\.sidebar\.open\s*\{[^}]*transform:\s*translateX\(0\)/.test(mobileCss)) {
    failures.push("src/app/globals.css: missing .sidebar.open drawer state.");
  }
  if (!/\.main-content\s*\{[^}]*margin-left:\s*0\b/.test(mobileCss)) {
    failures.push("src/app/globals.css: mobile .main-content must reset margin-left to 0.");
  }
  if (!/\.mobile-topbar\s*\{/.test(mobileCss)) {
    failures.push("src/app/globals.css: missing mobile topbar styles.");
  }
  if (!/\.sidebar-overlay\s*\{/.test(mobileCss)) {
    failures.push("src/app/globals.css: missing sidebar overlay styles.");
  }
}
if (!/\.table-scroll\s*\{[^}]*overflow-x:\s*auto/.test(css)) {
  failures.push("src/app/globals.css: missing .table-scroll horizontal scroll utility.");
}

// 3. Sidebar drawer controls and accessibility.
const sidebar = read("src/components/Sidebar.tsx");
for (const snippet of [
  "mobile-topbar",
  "aria-expanded={mobileOpen}",
  'aria-controls="app-sidebar"',
  "sidebar-overlay",
  'event.key === "Escape"',
  "setMobileOpen(false)",
]) {
  if (!sidebar.includes(snippet)) {
    failures.push(`src/components/Sidebar.tsx: missing mobile drawer guard (${snippet}).`);
  }
}

const files = walk(join(root, "src"), [".tsx", ".ts"]);

// 4. Every data table must be horizontally scrollable on small screens.
const scrollWrapperRe = /className="[^"]*(overflow-x-auto|table-scroll|overflow-auto)[^"]*"|overflowX:\s*["']auto["']/;
for (const file of files) {
  const src = readFileSync(file, "utf8");
  const rel = relative(root, file);
  const tableRe = /<table\b/g;
  let match;
  while ((match = tableRe.exec(src))) {
    const before = src.slice(Math.max(0, match.index - 500), match.index);
    if (!scrollWrapperRe.test(before)) {
      const line = src.slice(0, match.index).split("\n").length;
      failures.push(`${rel}:${line}: <table> must be wrapped in overflow-x-auto / .table-scroll.`);
    }
  }
}

// 5. No fixed inline pixel widths wider than a small phone on elements/layout.
//    (maxWidth / minWidth are allowed; responsive Tailwind classes are preferred.)
const fixedWidthRe = /style=\{\{[^}]*?(?<!max)(?<!min)\bwidth:\s*(\d{3,})\b[^}]*?\}\}/g;
for (const file of files) {
  const src = readFileSync(file, "utf8");
  const rel = relative(root, file);
  let match;
  while ((match = fixedWidthRe.exec(src))) {
    const line = src.slice(0, match.index).split("\n").length;
    failures.push(
      `${rel}:${line}: fixed inline width ${match[1]}px can overflow mobile — use w-full/sm:w-[...] or maxWidth.`
    );
  }
}

// 6. App shell pages must render the shared Sidebar (which owns the mobile drawer).
for (const file of files) {
  if (!file.includes(`${join("src", "app")}`)) continue;
  const src = readFileSync(file, "utf8");
  const rel = relative(root, file);
  if (/<main[^>]*className="[^"]*main-content/.test(src) && !src.includes("<Sidebar")) {
    failures.push(`${rel}: page uses .main-content without <Sidebar />.`);
  }
}

if (failures.length) {
  console.error("✗ Mobile responsiveness guardrails failed:\n");
  for (const failure of failures) console.error(`  - ${failure}`);
  console.error(`\n${failures.length} issue(s) found.`);
  process.exit(1);
}

console.log(
  `✓ Mobile responsiveness guardrails passed (${files.length} source files checked).`
);
