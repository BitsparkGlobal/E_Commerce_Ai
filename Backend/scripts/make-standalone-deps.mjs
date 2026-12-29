/**
 * Makes Backend/node_modules self-contained when built inside a pnpm workspace
 * so hosts like Hostinger (which copy only Backend/node_modules into the runtime
 * directory) do not end up with broken symlinks pointing to ../../node_modules/.pnpm.
 *
 * Uses hard links for regular files (fast, low disk usage) with copy fallback,
 * and rewrites symlinks so nothing escapes Backend/node_modules/.pnpm.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendDir = path.resolve(__dirname, '..');
const backendNm = path.join(backendDir, 'node_modules');
const rootPnpmDir = path.resolve(backendDir, '..', 'node_modules', '.pnpm');
const localPnpmDir = path.join(backendNm, '.pnpm');

if (!fs.existsSync(backendNm) || !fs.existsSync(rootPnpmDir)) {
  process.exit(0);
}

const pkgJson = JSON.parse(fs.readFileSync(path.join(backendDir, 'package.json'), 'utf8'));
const prodDepNames = new Set(Object.keys(pkgJson.dependencies ?? {}));

function getStoreEntryName(targetAbs) {
  const rel = path.relative(rootPnpmDir, targetAbs);
  if (rel.startsWith('..') || path.isAbsolute(rel)) return null;
  const first = rel.split(path.sep)[0];
  return first || null;
}

function isInsideDir(targetAbs, baseDir) {
  const rel = path.relative(baseDir, targetAbs);
  return !rel.startsWith('..') && !path.isAbsolute(rel);
}

function collectStoreDeps(startEntryName, seenEntries) {
  const queue = [startEntryName];
  while (queue.length > 0) {
    const entry = queue.shift();
    if (!entry || entry === 'node_modules' || seenEntries.has(entry)) continue;
    const entryDir = path.join(rootPnpmDir, entry);
    if (!fs.existsSync(entryDir)) continue;
    seenEntries.add(entry);

    const nmDir = path.join(entryDir, 'node_modules');
    if (!fs.existsSync(nmDir)) continue;

    const visitNm = (dir) => {
      for (const dirent of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, dirent.name);
        if (dirent.isDirectory() && !dirent.isSymbolicLink() && dirent.name.startsWith('@')) {
          visitNm(full);
          continue;
        }
        if (dirent.isSymbolicLink()) {
          const linkTarget = fs.readlinkSync(full);
          const resolved = path.resolve(path.dirname(full), linkTarget);
          const targetEntry = getStoreEntryName(resolved);
          if (targetEntry && !seenEntries.has(targetEntry)) {
            queue.push(targetEntry);
          }
        }
      }
    };
    visitNm(nmDir);
  }
}

function collectTopLevelLinks(nmDir, relPrefix = '') {
  const links = [];
  for (const dirent of fs.readdirSync(nmDir, { withFileTypes: true })) {
    if (dirent.name === '.pnpm' || dirent.name === '.bin' || dirent.name === '.cache') continue;
    const full = path.join(nmDir, dirent.name);
    const pkgName = relPrefix ? `${relPrefix}/${dirent.name}` : dirent.name;
    if (dirent.isDirectory() && !dirent.isSymbolicLink() && dirent.name.startsWith('@')) {
      links.push(...collectTopLevelLinks(full, dirent.name));
      continue;
    }
    if (dirent.isSymbolicLink()) {
      links.push({ pkgName, full, isProd: prodDepNames.has(pkgName) });
    }
  }
  return links;
}

function createLink(targetAbs, linkPath) {
  fs.mkdirSync(path.dirname(linkPath), { recursive: true });
  if (process.platform === 'win32') {
    fs.symlinkSync(targetAbs, linkPath, 'junction');
  } else {
    const relTarget = path.relative(path.dirname(linkPath), targetAbs);
    fs.symlinkSync(relTarget, linkPath);
  }
}

function copyTreePreserveLinks(src, dst) {
  const stat = fs.lstatSync(src);
  if (stat.isSymbolicLink()) {
    const rawTarget = fs.readlinkSync(src);
    const resolved = path.resolve(path.dirname(src), rawTarget);
    if (isInsideDir(resolved, rootPnpmDir)) {
      const mapped = path.join(localPnpmDir, path.relative(rootPnpmDir, resolved));
      createLink(mapped, dst);
    } else {
      createLink(resolved, dst);
    }
    return;
  }
  if (stat.isDirectory()) {
    fs.mkdirSync(dst, { recursive: true });
    for (const name of fs.readdirSync(src)) {
      copyTreePreserveLinks(path.join(src, name), path.join(dst, name));
    }
    return;
  }
  // Regular file: hardlink first (instant, zero extra disk), fall back to copy.
  try {
    fs.linkSync(src, dst);
  } catch {
    fs.copyFileSync(src, dst);
  }
}

const topLinks = collectTopLevelLinks(backendNm);
const escapingProdLinks = topLinks.filter(({ full, isProd }) => {
  if (!isProd) return false;
  const resolved = path.resolve(path.dirname(full), fs.readlinkSync(full));
  return Boolean(getStoreEntryName(resolved));
});

if (escapingProdLinks.length === 0) {
  console.log('[make-standalone-deps] Already self-contained; skipping.');
  process.exit(0);
}

const seenEntries = new Set();
for (const link of escapingProdLinks) {
  const resolved = path.resolve(path.dirname(link.full), fs.readlinkSync(link.full));
  const entry = getStoreEntryName(resolved);
  if (entry) collectStoreDeps(entry, seenEntries);
}

console.log(
  `[make-standalone-deps] Vendoring ${seenEntries.size} production pnpm store entries into Backend/node_modules/.pnpm ...`,
);

fs.rmSync(localPnpmDir, { recursive: true, force: true });
fs.mkdirSync(localPnpmDir, { recursive: true });

for (const entry of seenEntries) {
  const src = path.join(rootPnpmDir, entry);
  const dst = path.join(localPnpmDir, entry);
  copyTreePreserveLinks(src, dst);
}

let rewritten = 0;
for (const link of escapingProdLinks) {
  const resolved = path.resolve(path.dirname(link.full), fs.readlinkSync(link.full));
  const mapped = path.join(localPnpmDir, path.relative(rootPnpmDir, resolved));
  fs.unlinkSync(link.full);
  createLink(mapped, link.full);
  rewritten += 1;
}

console.log(`[make-standalone-deps] Done. Rewrote ${rewritten} top-level prod symlinks.`);
