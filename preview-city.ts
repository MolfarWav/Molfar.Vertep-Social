// Local preview of Social (city branch): builds the app and serves it on its own port.
// The app runs in design-preview mode (`?screen=...` on mock data): no engine, no real chats or profiles.
// Run it with Social-City.bat. It also serves docs/concepts/ at /concepts/ when that folder exists.
import { join, normalize, extname } from "node:path"
import { existsSync, mkdirSync, writeFileSync, unlinkSync, readFileSync } from "node:fs"

const root = import.meta.dir
const PORT = 18847
const url = `http://127.0.0.1:${PORT}`
const lock = join(root, ".city-preview.lock")
const dist = join(root, "dist")
const concepts = join(root, "docs", "concepts")
const townArt = join(root, "src", "screens", "city", "town-art")
const instance = crypto.randomUUID()
const START = "/?screen=messenger&theme=vertep&lang=en"

const alive = async () => {
  try {
    const h = await fetch(url + "/health", { signal: AbortSignal.timeout(1300) }).then((r) => r.json())
    const s = JSON.parse(readFileSync(lock, "utf8"))
    return !!s.instance && s.instance === h.instance
  } catch {
    return false
  }
}
const open = () => {
  if (process.env.SOCIAL_PREVIEW_NO_BROWSER) return
  Bun.spawn(["rundll32.exe", "url.dll,FileProtocolHandler", url + START], { stdout: "ignore", stderr: "ignore" }).unref()
}

if (await alive()) {
  console.log("Preview is already running at " + url)
  open()
  process.exit(0)
}

console.log("Building Social ...")
const build = Bun.spawnSync([process.execPath, "build", "./index.html", "--outdir", "dist"], {
  cwd: root,
  stdout: "inherit",
  stderr: "inherit",
})
if (build.exitCode !== 0) {
  console.error("Build failed.")
  process.exit(build.exitCode ?? 1)
}

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".woff2": "font/woff2", ".woff": "font/woff", ".svg": "image/svg+xml", ".png": "image/png",
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif",
}
const within = (base: string, rel: string) => {
  const f = normalize(join(base, rel))
  return f.startsWith(base) ? f : null
}

const server = Bun.serve({
  hostname: "127.0.0.1",
  port: PORT,
  async fetch(req) {
    const path = decodeURIComponent(new URL(req.url).pathname)
    if (path === "/health") return Response.json({ ok: true, instance })
    let file: string | null
    if (path.startsWith("/concepts/") && existsSync(concepts)) {
      let rel = path.slice("/concepts/".length)
      if (!rel || rel.endsWith("/")) rel += "index.html"
      file = within(concepts, rel)
    } else if (path.startsWith("/town-art/")) {
      file = within(townArt, path.slice("/town-art/".length)) // the stock pictures of the town, as the app bundles them
    } else if (/^\/plugins\/[a-z]+\/plugin\.js$/.test(path)) {
      file = join(root, path) // the plugins the preview runs in the page (src/lib/preview-plugin.ts)
    } else {
      file = within(dist, path === "/" ? "index.html" : path)
    }
    if (!file || !existsSync(file)) return new Response("Not found", { status: 404 })
    const f = Bun.file(file)
    return new Response(f, { headers: { "content-type": TYPES[extname(file)] || "application/octet-stream", "cache-control": "no-store" } })
  },
})

writeFileSync(lock, JSON.stringify({ instance, pid: process.pid, url }))
const cleanup = () => { try { unlinkSync(lock) } catch {} }
process.on("exit", cleanup)
process.on("SIGINT", () => { cleanup(); process.exit(0) })
console.log(`Social (city) preview: ${url}${START}`)
console.log("Press Ctrl+C to stop.")
open()
void server
