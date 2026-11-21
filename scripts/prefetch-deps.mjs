/**
 * Prefetch large npm tarballs using parallel range requests.
 *
 * Why: this network throttles each TCP flow to ~100 KB/s, so a single 20-40 MB
 * tarball gets reset (ECONNRESET) before it finishes and `npm install` aborts.
 * Downloading the same file in 16 parallel ranges reaches ~1 MB/s and completes.
 *
 * Usage:  npm run deps:prefetch
 * Then:   npm install
 */
import { readFile } from "node:fs/promises";
import { readFileSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import https from "node:https";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const MIN_MB = Number(process.env.PREFETCH_MIN_MB ?? 4);
const PARTS = Number(process.env.PREFETCH_PARTS ?? 16);
const PROBE_CONCURRENCY = 12;
const DOWNLOAD_CONCURRENCY = 3;
const AGENT = new https.Agent({ keepAlive: false, maxSockets: 32 });

function request(url, headers) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { agent: AGENT, headers }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        return request(res.headers.location, headers).then(resolve, reject);
      }
      resolve(res);
    });
    req.setTimeout(120000, () => req.destroy(new Error("timeout")));
    req.on("error", reject);
  });
}

async function probeSize(url) {
  try {
    const res = await request(url, { "user-agent": "prefetch", range: "bytes=0-0" });
    const range = res.headers["content-range"];
    const total = range ? Number(range.split("/")[1]) : Number(res.headers["content-length"]);
    res.resume();
    return Number.isFinite(total) ? total : 0;
  } catch {
    return 0;
  }
}

async function fetchPart(url, start, end, attempt = 0) {
  try {
    const res = await request(url, {
      "user-agent": "prefetch",
      range: `bytes=${start}-${end}`,
      "accept-encoding": "identity",
    });
    if (res.statusCode !== 206) {
      res.resume();
      throw new Error(`status ${res.statusCode}`);
    }
    const chunks = [];
    for await (const chunk of res) chunks.push(chunk);
    return Buffer.concat(chunks);
  } catch (err) {
    if (attempt < 3) return fetchPart(url, start, end, attempt + 1);
    throw err;
  }
}

async function parallelDownload(url, total) {
  const size = Math.ceil(total / PARTS);
  const parts = [];
  for (let i = 0; i < PARTS; i++) {
    const start = i * size;
    const end = Math.min(total - 1, start + size - 1);
    if (start <= end) parts.push(fetchPart(url, start, end));
  }
  return Buffer.concat(await Promise.all(parts));
}

async function mapLimit(items, limit, worker) {
  const results = [];
  let index = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (index < items.length) {
      const current = index++;
      results[current] = await worker(items[current], current);
    }
  });
  await Promise.all(runners);
  return results;
}

function cacheArgs() {
  const cache = process.env.npm_config_cache;
  return cache ? ["--cache", cache] : [];
}

async function main() {
  const lock = JSON.parse(await readFile(join(ROOT, "package-lock.json"), "utf8"));
  const urls = new Map();
  for (const [key, pkg] of Object.entries(lock.packages ?? {})) {
    // Skip optional packages built for other OS/CPU (e.g. the linux/darwin SWC
    // binaries that would otherwise pull ~300 MB of useless downloads).
    if (Array.isArray(pkg.os) && !pkg.os.includes(process.platform)) continue;
    if (Array.isArray(pkg.cpu) && !pkg.cpu.includes(process.arch)) continue;

    let resolved = pkg.resolved;
    if (!resolved || !resolved.startsWith("https://")) {
      // Some entries (e.g. seeded via `npm cache add`) have no resolved URL.
      if (!pkg.version) continue;
      const base = key.replace(/^node_modules\//, "").split("node_modules/").pop();
      const tarball = base.includes("/") ? base.split("/")[1] : base;
      resolved = `https://registry.npmjs.org/${base}/-/${tarball}-${pkg.version}.tgz`;
    }
    if (!resolved.includes(".tgz")) continue;
    urls.set(resolved, key.replace(/^node_modules\//, ""));
  }
  const list = [...urls.entries()];
  console.log(`Checking ${list.length} tarballs (min ${MIN_MB} MB)...`);

  const sized = await mapLimit(list, PROBE_CONCURRENCY, async ([url, name]) => ({
    url,
    name,
    size: await probeSize(url),
  }));

  const big = sized.filter((item) => item.size >= MIN_MB * 1024 * 1024);
  if (big.length === 0) {
    console.log("Nothing large to prefetch.");
    return;
  }
  const totalMb = big.reduce((sum, item) => sum + item.size, 0) / 1024 / 1024;
  console.log(`Prefetching ${big.length} file(s), ${totalMb.toFixed(1)} MB total.`);

  const workDir = join(tmpdir(), "dsh-npm-prefetch");
  rmSync(workDir, { recursive: true, force: true });
  mkdirSync(workDir, { recursive: true });

  let done = 0;
  await mapLimit(big, DOWNLOAD_CONCURRENCY, async (item) => {
    const file = join(workDir, item.url.split("/").pop());
    const buffer = await parallelDownload(item.url, item.size);
    writeFileSync(file, buffer);
    const add = spawnSync("npm", ["cache", "add", ...cacheArgs(), file], {
      stdio: "inherit",
      shell: true,
      cwd: ROOT,
    });
    if (add.status !== 0) throw new Error(`npm cache add failed for ${item.name}`);
    done += 1;
    console.log(`  [${done}/${big.length}] ${item.name} (${(item.size / 1024 / 1024).toFixed(1)} MB) cached`);
  });

  rmSync(workDir, { recursive: true, force: true });
  console.log("Done. Now run: npm install");
}

main().catch((err) => {
  console.error("prefetch failed:", err.message);
  process.exit(1);
});
