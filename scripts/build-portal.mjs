import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const APPS_DIR = join(ROOT, "apps");
const DIST_DIR = join(ROOT, "dist");
const STUDIO_MAP_PATH = join(ROOT, "tracking", "studio-map.json");

const STUDIO_LABELS = {
  "commercial-studio": "Коммерция",
  "finance-studio": "Финансы",
  "3d-studio": "3D",
  "engineering-studio": "Инженерия",
  "project-management-studio": "Проекты",
  standalone: "Отдельные",
};

const STUDIO_ORDER = [
  "commercial-studio",
  "finance-studio",
  "3d-studio",
  "engineering-studio",
  "project-management-studio",
  "standalone",
];

function publicStudio(studio) {
  if (studio === "cfo-studio") return "finance-studio";
  return studio;
}

function log(message) {
  process.stdout.write(`${message}\n`);
}

function fail(message) {
  process.stderr.write(`${message}\n`);
  process.exit(1);
}

function bunBin() {
  const local = join(homedir(), ".bun", "bin", "bun");
  if (existsSync(local)) return local;
  const which = spawnSync("bash", ["-lc", "command -v bun"], { encoding: "utf8" });
  if (which.status === 0 && which.stdout.trim()) return which.stdout.trim();
  return null;
}

function ensureBun() {
  const existing = bunBin();
  if (existing) return existing;
  log("Installing Bun");
  const install = spawnSync("bash", ["-lc", "curl -fsSL https://bun.sh/install | bash"], {
    stdio: "inherit",
  });
  if (install.status !== 0) fail("Failed to install Bun");
  const installed = bunBin();
  if (!installed) fail("Bun is still missing after install");
  return installed;
}

function run(command, args, cwd, env = {}) {
  const result = spawnSync(command, args, {
    cwd,
    env: { ...process.env, ...env },
    stdio: "inherit",
  });
  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(" ")} failed in ${cwd} with exit ${result.status}`);
  }
}

function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

function htmlTitle(appDir) {
  const indexPath = join(appDir, "index.html");
  if (!existsSync(indexPath)) return "";
  const html = readFileSync(indexPath, "utf8");
  const match = html.match(/<title>([^<]*)<\/title>/i);
  return match ? match[1].trim() : "";
}

function nextTitle(appDir) {
  const layoutCandidates = [
    join(appDir, "src", "app", "layout.tsx"),
    join(appDir, "app", "layout.tsx"),
  ];
  for (const layoutPath of layoutCandidates) {
    if (!existsSync(layoutPath)) continue;
    const source = readFileSync(layoutPath, "utf8");
    const match = source.match(/title:\s*["']([^"']+)["']/);
    if (match) return match[1].trim();
  }
  return "";
}

function packageTitle(appDir) {
  const pkgPath = join(appDir, "package.json");
  if (!existsSync(pkgPath)) return "";
  const pkg = readJson(pkgPath);
  return typeof pkg.description === "string" ? pkg.description.trim() : "";
}

function classifyApp(appDir) {
  if (existsSync(join(appDir, "vite.config.ts")) || existsSync(join(appDir, "vite.config.js"))) {
    return "vite";
  }
  if (
    existsSync(join(appDir, "next.config.ts")) ||
    existsSync(join(appDir, "next.config.js")) ||
    existsSync(join(appDir, "next.config.mjs"))
  ) {
    return "next";
  }
  const pkgPath = join(appDir, "package.json");
  if (existsSync(pkgPath)) {
    const pkg = readJson(pkgPath);
    if (pkg.scripts?.build && existsSync(join(appDir, "public", "index.html"))) {
      return "esbuild-static";
    }
    if (existsSync(join(appDir, "index.html")) || existsSync(join(appDir, "public", "index.html"))) {
      return "static";
    }
  }
  if (existsSync(join(appDir, "index.html"))) return "static";
  return "docs";
}

function discoverApps() {
  return readdirSync(APPS_DIR)
    .filter((name) => statSync(join(APPS_DIR, name)).isDirectory())
    .sort()
    .map((slug) => {
      const dir = join(APPS_DIR, slug);
      return { slug, dir, kind: classifyApp(dir) };
    });
}

function installApp(app, bun) {
  if (!existsSync(join(app.dir, "package.json"))) return;
  const frozen = existsSync(join(app.dir, "bun.lock")) || existsSync(join(app.dir, "bun.lockb"));
  const args = frozen ? ["install", "--frozen-lockfile"] : ["install"];
  const first = spawnSync(bun, args, {
    cwd: app.dir,
    env: process.env,
    stdio: "inherit",
  });
  if (first.status === 0) return;
  log(`${app.slug}: frozen install failed, retrying bun install`);
  run(bun, ["install"], app.dir);
}

function copyDir(from, to) {
  mkdirSync(to, { recursive: true });
  cpSync(from, to, { recursive: true });
}

function emptyDir(path) {
  rmSync(path, { recursive: true, force: true });
  mkdirSync(path, { recursive: true });
}

function buildVite(app, bun) {
  const pkg = readJson(join(app.dir, "package.json"));
  if (pkg.scripts?.prebuild) {
    run(bun, ["run", "prebuild"], app.dir);
  }
  if (pkg.scripts?.["compile-data"] && !pkg.scripts?.prebuild) {
    run(bun, ["run", "compile-data"], app.dir);
  }
  const base = `/${app.slug}/`;
  run(bun, ["x", "vite", "build", "--base", base], app.dir, {
    PORTAL_BASE: base,
  });
  const outDir = join(app.dir, "dist");
  if (!existsSync(join(outDir, "index.html"))) {
    throw new Error(`${app.slug}: Vite build produced no dist/index.html`);
  }
  copyDir(outDir, join(DIST_DIR, app.slug));
}

function withSkippedApi(appDir, fn) {
  const apiDir = join(appDir, "src", "app", "api");
  const skipDir = join(appDir, ".portal-skip-api");
  const moved = existsSync(apiDir);
  if (moved) {
    rmSync(skipDir, { recursive: true, force: true });
    renameSync(apiDir, skipDir);
  }
  try {
    return fn();
  } finally {
    if (moved && existsSync(skipDir)) {
      if (existsSync(apiDir)) rmSync(apiDir, { recursive: true, force: true });
      renameSync(skipDir, apiDir);
    }
  }
}

function buildNext(app, bun) {
  const base = `/${app.slug}`;
  withSkippedApi(app.dir, () => {
    rmSync(join(app.dir, "out"), { recursive: true, force: true });
    rmSync(join(app.dir, ".next"), { recursive: true, force: true });
    const env = {
      PORTAL_BASE: base,
      NEXT_PUBLIC_PORTAL_BASE: base,
    };
    const first = spawnSync(bun, ["x", "next", "build"], {
      cwd: app.dir,
      env: { ...process.env, ...env },
      encoding: "utf8",
    });
    if (first.stdout) process.stdout.write(first.stdout);
    if (first.stderr) process.stderr.write(first.stderr);
    if (first.status !== 0) {
      const combined = `${first.stdout ?? ""}\n${first.stderr ?? ""}`;
      if (combined.includes("Retry the same command to continue")) {
        log(`${app.slug}: retrying Next build after upgrade nudge`);
        run(bun, ["x", "next", "build"], app.dir, env);
      } else {
        throw new Error(`${bun} x next build failed in ${app.dir} with exit ${first.status}`);
      }
    }
  });
  const outDir = join(app.dir, "out");
  if (!existsSync(join(outDir, "index.html"))) {
    throw new Error(`${app.slug}: Next export produced no out/index.html`);
  }
  copyDir(outDir, join(DIST_DIR, app.slug));
}

function buildEsbuildStatic(app, bun) {
  run(bun, ["run", "build"], app.dir);
  const publicDir = join(app.dir, "public");
  if (!existsSync(join(publicDir, "index.html"))) {
    throw new Error(`${app.slug}: static build produced no public/index.html`);
  }
  copyDir(publicDir, join(DIST_DIR, app.slug));
}

function buildStatic(app) {
  const source = existsSync(join(app.dir, "index.html"))
    ? app.dir
    : join(app.dir, "public");
  if (!existsSync(join(source, "index.html"))) {
    throw new Error(`${app.slug}: static app has no index.html`);
  }
  const dest = join(DIST_DIR, app.slug);
  mkdirSync(dest, { recursive: true });
  for (const name of readdirSync(source)) {
    if (name === "node_modules" || name.startsWith(".")) continue;
    cpSync(join(source, name), join(dest, name), { recursive: true });
  }
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function docsSummary(app) {
  if (app.slug === "threejs-astra-graphics") {
    return "Исследование качества браузерной 3D-графики: WebGPU, материалы, свет и проверка кадров.";
  }
  const planPath = join(app.dir, "PLAN.md");
  if (existsSync(planPath)) {
    const text = readFileSync(planPath, "utf8");
    const goal = text.match(/## Goal\n([\s\S]*?)(\n## |\n$)/);
    if (goal) return goal[1].replace(/\s+/g, " ").trim();
  }
  return "Материалы приложения собраны в репозитории.";
}

function buildDocs(app, meta) {
  const dest = join(DIST_DIR, app.slug);
  mkdirSync(dest, { recursive: true });
  const title = meta.title;
  const summary = docsSummary(app);
  writeFileSync(
    join(dest, "index.html"),
    `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)}</title>
  <style>
    :root { color-scheme: dark; }
    body { margin: 0; font-family: "Segoe UI", system-ui, sans-serif; background: #0f1419; color: #e8eef4; }
    main { max-width: 44rem; margin: 0 auto; padding: 3rem 1.25rem; line-height: 1.55; }
    a { color: #8ec8ff; }
    p { color: #c5d0da; }
  </style>
</head>
<body>
  <main>
    <p><a href="/">Каталог</a></p>
    <h1>${escapeHtml(title)}</h1>
    <p>${escapeHtml(summary)}</p>
  </main>
</body>
</html>
`,
  );
}

function loadStudioMap() {
  if (!existsSync(STUDIO_MAP_PATH)) return { demos: [] };
  return readJson(STUDIO_MAP_PATH);
}

function collectCards(apps, studioMap) {
  const bySlug = new Map((studioMap.demos ?? []).map((demo) => [demo.slug, demo]));
  return apps.map((app) => {
    const mapped = bySlug.get(app.slug);
    const title =
      mapped?.title ||
      htmlTitle(app.dir) ||
      nextTitle(app.dir) ||
      packageTitle(app.dir) ||
      app.slug;
    const mappedStudio = mapped?.studio ? publicStudio(mapped.studio) : "standalone";
    const studio = STUDIO_LABELS[mappedStudio] ? mappedStudio : "standalone";
    return {
      slug: app.slug,
      title,
      studio,
      studioLabel: STUDIO_LABELS[studio],
    };
  });
}

function writeGallery(cards) {
  const grouped = STUDIO_ORDER.map((studio) => ({
    studio,
    label: STUDIO_LABELS[studio],
    cards: cards.filter((card) => card.studio === studio),
  })).filter((group) => group.cards.length > 0);

  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Каталог приложений</title>
  <link rel="icon" href="/favicon.svg" />
  <link rel="stylesheet" href="/portal.css" />
</head>
<body>
  <header class="top">
    <div>
      <p class="eyebrow">tech-demos</p>
      <h1>Каталог приложений</h1>
    </div>
    <p class="count" id="count">${cards.length}</p>
  </header>
  <section class="toolbar">
    <label class="search">
      <span>Поиск</span>
      <input id="search" type="search" placeholder="Название или адрес" autocomplete="off" />
    </label>
    <div class="filters" id="filters">
      <button type="button" data-studio="all" class="active">Все</button>
      ${STUDIO_ORDER.map(
        (studio) =>
          `<button type="button" data-studio="${studio}">${STUDIO_LABELS[studio]}</button>`,
      ).join("")}
    </div>
  </section>
  <main id="gallery">
    ${grouped
      .map(
        (group) => `<section class="studio" data-studio="${group.studio}">
      <h2>${group.label}</h2>
      <div class="grid">
        ${group.cards
          .map(
            (card) => `<a class="card" href="/${card.slug}/" data-studio="${card.studio}" data-text="${escapeHtml(
              `${card.title} ${card.slug} ${card.studioLabel}`,
            )}">
          <span class="studio-tag">${escapeHtml(card.studioLabel)}</span>
          <strong>${escapeHtml(card.title)}</strong>
          <span class="slug">/${escapeHtml(card.slug)}/</span>
        </a>`,
          )
          .join("\n        ")}
      </div>
    </section>`,
      )
      .join("\n    ")}
  </main>
  <script src="/portal.js"></script>
</body>
</html>
`;

  const css = `:root {
  color-scheme: dark;
  --bg: #0e1318;
  --panel: #171e26;
  --line: #2a3540;
  --text: #eef3f7;
  --muted: #93a1ad;
  --accent: #7eb6e8;
}
* { box-sizing: border-box; }
body {
  margin: 0;
  font-family: "Segoe UI", system-ui, sans-serif;
  background: var(--bg);
  color: var(--text);
}
.top, .toolbar, main { width: min(1120px, calc(100% - 2rem)); margin: 0 auto; }
.top {
  display: flex;
  justify-content: space-between;
  align-items: end;
  gap: 1rem;
  padding: 2.2rem 0 1.2rem;
}
.eyebrow { margin: 0 0 0.35rem; color: var(--muted); letter-spacing: 0.08em; text-transform: uppercase; font-size: 0.75rem; }
h1 { margin: 0; font-size: clamp(1.8rem, 4vw, 2.6rem); }
.count {
  margin: 0;
  min-width: 3.2rem;
  text-align: center;
  padding: 0.45rem 0.8rem;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: var(--panel);
  font-variant-numeric: tabular-nums;
}
.toolbar { display: grid; gap: 0.9rem; padding-bottom: 1.4rem; }
.search { display: grid; gap: 0.35rem; color: var(--muted); font-size: 0.85rem; }
.search input {
  width: 100%;
  border: 1px solid var(--line);
  background: var(--panel);
  color: var(--text);
  border-radius: 10px;
  padding: 0.75rem 0.9rem;
  font: inherit;
}
.filters { display: flex; flex-wrap: wrap; gap: 0.45rem; }
.filters button {
  border: 1px solid var(--line);
  background: transparent;
  color: var(--text);
  border-radius: 999px;
  padding: 0.4rem 0.8rem;
  cursor: pointer;
}
.filters button.active { background: var(--accent); color: #0b1218; border-color: var(--accent); }
.studio { padding: 0.4rem 0 1.6rem; }
.studio h2 { margin: 0 0 0.8rem; font-size: 1.05rem; color: var(--muted); font-weight: 600; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 0.8rem; }
.card {
  display: grid;
  gap: 0.45rem;
  min-height: 8.2rem;
  padding: 1rem;
  border: 1px solid var(--line);
  border-radius: 14px;
  background: var(--panel);
  color: inherit;
  text-decoration: none;
}
.card:hover { border-color: var(--accent); }
.studio-tag { color: var(--accent); font-size: 0.75rem; }
.card strong { font-size: 1.02rem; line-height: 1.35; }
.slug { color: var(--muted); font-size: 0.82rem; }
.hidden { display: none !important; }
@media (max-width: 640px) {
  .top { align-items: start; flex-direction: column; }
}
`;

  const js = `const search = document.getElementById("search");
const filters = document.getElementById("filters");
const count = document.getElementById("count");
const cards = [...document.querySelectorAll(".card")];
const studios = [...document.querySelectorAll(".studio")];
let studio = "all";

function apply() {
  const query = search.value.trim().toLowerCase();
  let visible = 0;
  for (const card of cards) {
    const matchesStudio = studio === "all" || card.dataset.studio === studio;
    const matchesQuery = !query || card.dataset.text.toLowerCase().includes(query);
    const show = matchesStudio && matchesQuery;
    card.classList.toggle("hidden", !show);
    if (show) visible += 1;
  }
  for (const section of studios) {
    const any = [...section.querySelectorAll(".card")].some((card) => !card.classList.contains("hidden"));
    section.classList.toggle("hidden", !any);
  }
  count.textContent = String(visible);
}

filters.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  studio = button.dataset.studio;
  for (const item of filters.querySelectorAll("button")) {
    item.classList.toggle("active", item === button);
  }
  apply();
});
search.addEventListener("input", apply);
`;

  writeFileSync(join(DIST_DIR, "index.html"), html);
  writeFileSync(join(DIST_DIR, "portal.css"), css);
  writeFileSync(join(DIST_DIR, "portal.js"), js);
  writeFileSync(
    join(DIST_DIR, "favicon.svg"),
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#171e26"/><path d="M8 10h16v3H8zm0 6h16v3H8zm0 6h10v3H8z" fill="#7eb6e8"/></svg>`,
  );
  writeFileSync(join(DIST_DIR, "favicon.ico"), faviconIco());
}

function faviconIco() {
  const size = 16;
  const pixels = Buffer.alloc(size * size * 4);
  for (let i = 0; i < size * size; i += 1) {
    pixels[i * 4] = 0x26;
    pixels[i * 4 + 1] = 0x1e;
    pixels[i * 4 + 2] = 0x17;
    pixels[i * 4 + 3] = 0xff;
  }
  const header = Buffer.alloc(40);
  header.writeUInt32LE(40, 0);
  header.writeInt32LE(size, 4);
  header.writeInt32LE(size * 2, 8);
  header.writeUInt16LE(1, 12);
  header.writeUInt16LE(32, 14);
  header.writeUInt32LE(pixels.length, 20);
  const mask = Buffer.alloc(Math.ceil(size / 32) * 4 * size);
  const image = Buffer.concat([header, pixels, mask]);
  const dir = Buffer.alloc(6);
  dir.writeUInt16LE(1, 2);
  dir.writeUInt16LE(1, 4);
  const entry = Buffer.alloc(16);
  entry[0] = size;
  entry[1] = size;
  entry.writeUInt16LE(1, 4);
  entry.writeUInt16LE(32, 6);
  entry.writeUInt32LE(image.length, 8);
  entry.writeUInt32LE(22, 12);
  return Buffer.concat([dir, entry, image]);
}

function assertConfidential(cards) {
  const blob = JSON.stringify(cards).toLowerCase();
  const banned = ["полати", "резюме", "curriculum", "job search", "черновик", "учебные данные", "cfo", "coo"];
  for (const word of banned) {
    if (blob.includes(word)) fail(`Gallery metadata contains banned term: ${word}`);
  }
}

function main() {
  const bun = ensureBun();
  process.env.PATH = `${dirname(bun)}:${process.env.PATH ?? ""}`;
  const apps = discoverApps();
  if (apps.length === 0) fail("No apps found under apps/");

  emptyDir(DIST_DIR);
  const studioMap = loadStudioMap();
  const cards = collectCards(apps, studioMap);
  assertConfidential(cards);

  const failures = [];
  for (const app of apps) {
    log(`\n== ${app.slug} (${app.kind}) ==`);
    try {
      installApp(app, bun);
      switch (app.kind) {
        case "vite":
          buildVite(app, bun);
          break;
        case "next":
          buildNext(app, bun);
          break;
        case "esbuild-static":
          buildEsbuildStatic(app, bun);
          break;
        case "static":
          buildStatic(app);
          break;
        case "docs":
          buildDocs(
            app,
            cards.find((card) => card.slug === app.slug) ?? { title: app.slug },
          );
          break;
        default: {
          const exhaustive = app.kind;
          throw new Error(`Unhandled app kind: ${exhaustive}`);
        }
      }
      const indexPath = join(DIST_DIR, app.slug, "index.html");
      if (!existsSync(indexPath)) {
        throw new Error(`${app.slug}: missing dist/${app.slug}/index.html`);
      }
      log(`built ${app.slug}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      failures.push(`${app.slug}: ${message}`);
      log(`FAILED ${app.slug}: ${message}`);
    }
  }

  writeGallery(cards);

  const missing = apps.filter((app) => !existsSync(join(DIST_DIR, app.slug, "index.html")));
  if (failures.length || missing.length) {
    fail(
      [
        "Portal build failed.",
        ...failures,
        ...missing.map((app) => `${app.slug}: missing output`),
      ].join("\n"),
    );
  }

  log(`\nPortal built ${apps.length} apps into dist/`);
}

main();
