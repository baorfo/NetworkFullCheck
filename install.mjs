#!/usr/bin/env node
// Instalador do Kore Net Diag (formato hub: pasta autocontida em <Kore>/plugins/<id>).
// Uso:
//   node install.mjs                      instala em %LOCALAPPDATA%\Kore\plugins\kore-net-diag e registra em _installed.json
//   node install.mjs --dest <pasta>       instala em pasta alternativa (nao registra por padrao)
//   node install.mjs --no-register        copia sem tocar em _installed.json
//   node install.mjs --force              reescreve arquivos mesmo identicos
// Exit codes: 0 sucesso, 1 falha, 2 uso invalido.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs"
import { createHash } from "node:crypto"
import { homedir } from "node:os"
import { basename, dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const PKG_ROOT = dirname(fileURLToPath(import.meta.url))
const ALLOWED_PERMS = new Set(["ui.inject", "ui.network", "storage.read"])
const MAX_BYTES = 512 * 1024
const SKIP = new Set(["node_modules", ".git", "install.mjs", ".DS_Store"])

function usage(code) {
  console.log(`Kore Net Diag - install.mjs

Uso:
  node install.mjs [--dest <pasta>] [--no-register] [--force] [--help]

Opcoes:
  --dest <pasta>   pasta de destino (padrao: %LOCALAPPDATA%\\Kore\\plugins\\kore-net-diag)
  --register       atualiza _installed.json mesmo com --dest alternativo
  --no-register    nao atualiza _installed.json do Kore
  --force          reescreve arquivos mesmo quando o conteudo e identico
  --help           mostra esta ajuda

Exit codes: 0 sucesso, 1 falha, 2 uso invalido`)
  process.exit(code)
}

function parseArgs(argv) {
  const out = { dest: "", register: null, force: false }
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === "--help" || arg === "-h") usage(0)
    if (arg === "--force") { out.force = true; continue }
    if (arg === "--register") { out.register = true; continue }
    if (arg === "--no-register") { out.register = false; continue }
    if (arg === "--dest") {
      const value = argv[++i]
      if (!value || value.startsWith("--")) { console.error("install: --dest exige um caminho"); usage(2) }
      out.dest = value
      continue
    }
    if (arg.startsWith("--dest=")) {
      out.dest = arg.slice("--dest=".length)
      if (!out.dest) { console.error("install: --dest vazio"); usage(2) }
      continue
    }
    console.error("install: argumento desconhecido: " + arg)
    usage(2)
  }
  return out
}

function defaultPluginsDir() {
  const local = process.env.LOCALAPPDATA
  if (local) return join(local, "Kore", "plugins")
  const xdg = process.env.XDG_DATA_HOME
  if (xdg) return join(xdg, "Kore", "plugins")
  return join(homedir(), ".local", "share", "Kore", "plugins")
}

function sha256File(path) {
  return createHash("sha256").update(readFileSync(path)).digest("hex")
}

function listFiles(dir, prefix = "") {
  const out = []
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue
    const full = join(dir, name)
    const rel = prefix ? prefix + "/" + name : name
    const st = statSync(full)
    if (st.isDirectory()) out.push(...listFiles(full, rel))
    else if (st.isFile()) out.push(rel)
  }
  return out.sort()
}

function validatePackage() {
  const manifestPath = join(PKG_ROOT, "kore.json")
  if (!existsSync(manifestPath)) throw new Error("kore.json ausente no pacote")
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"))
  for (const field of ["id", "name", "version", "description", "entry_js", "entry_css"]) {
    if (typeof manifest[field] !== "string" || !manifest[field].trim()) throw new Error("kore.json: campo ausente: " + field)
  }
  if (!/^[a-z0-9][a-z0-9-]*$/.test(manifest.id)) throw new Error("kore.json: id invalido: " + manifest.id)
  if (!Array.isArray(manifest.permissions)) throw new Error("kore.json: permissions deve ser array")
  for (const perm of manifest.permissions) {
    if (!ALLOWED_PERMS.has(perm)) throw new Error("kore.json: permissao desconhecida: " + perm)
  }
  for (const rel of [manifest.entry_js, manifest.entry_css]) {
    const path = join(PKG_ROOT, rel)
    if (!existsSync(path)) throw new Error("arquivo de entrada ausente: " + rel)
    const size = statSync(path).size
    if (size > MAX_BYTES) throw new Error(rel + " excede 512 KB: " + size + " bytes")
    if (size === 0) throw new Error(rel + " esta vazio")
  }
  return manifest
}

function copyPackage(dest, force) {
  const files = listFiles(PKG_ROOT)
  const written = []
  const unchanged = []
  const destRoot = resolve(dest)
  if (!existsSync(destRoot)) mkdirSync(destRoot, { recursive: true })
  for (const rel of files) {
    const src = join(PKG_ROOT, rel)
    const dst = join(destRoot, rel)
    mkdirSync(dirname(dst), { recursive: true })
    if (!force && existsSync(dst) && sha256File(src) === sha256File(dst)) {
      unchanged.push(rel)
      continue
    }
    cpSync(src, dst, { force: true })
    written.push(rel)
  }
  return { written, unchanged, bytes: files.reduce((n, rel) => n + statSync(join(PKG_ROOT, rel)).size, 0), files }
}

function registerPlugin(pluginsDir, manifest, force) {
  const registryPath = join(pluginsDir, "_installed.json")
  let registry = {}
  if (existsSync(registryPath)) {
    const raw = readFileSync(registryPath, "utf8").trim()
    if (raw) {
      try {
        registry = JSON.parse(raw)
      } catch (err) {
        throw new Error("_installed.json invalido, nao sobrescrito: " + err.message)
      }
      if (!registry || typeof registry !== "object" || Array.isArray(registry)) {
        throw new Error("_installed.json com formato inesperado, nao sobrescrito")
      }
    }
  }
  const previous = registry[manifest.id]
  const sameVersion = previous && previous.version === manifest.version && previous.installed_at
  if (!force && sameVersion && previous.entry_js === manifest.entry_js && previous.entry_css === manifest.entry_css) {
    return { registryPath, changed: false, entry: previous }
  }
  const entry = {
    ...manifest,
    enabled: previous && typeof previous.enabled === "boolean" ? previous.enabled : true,
    installed_at: sameVersion ? previous.installed_at : Math.floor(Date.now() / 1000),
  }
  registry[manifest.id] = entry
  const tmp = registryPath + ".tmp-" + process.pid
  writeFileSync(tmp, JSON.stringify(registry, null, 2) + "\n", "utf8")
  try {
    writeFileSync(registryPath + ".bak", existsSync(registryPath) ? readFileSync(registryPath) : "{}", "utf8")
    renameSync(tmp, registryPath)
  } catch (err) {
    try { rmSync(tmp, { force: true }) } catch {}
    throw err
  }
  return { registryPath, changed: true, entry }
}

function main() {
  const args = parseArgs(process.argv.slice(2))
  const manifest = validatePackage()
  const pluginsDir = args.dest ? resolve(args.dest) : defaultPluginsDir()
  const dest = args.dest ? resolve(args.dest) : join(pluginsDir, manifest.id)
  // --dest aponta para a pasta do plugin; se apontar para a pasta plugins, usa <dest>/<id>.
  const finalDest = basename(dest) === manifest.id ? dest : join(dest, manifest.id)
  const register = args.register === null ? !args.dest : args.register

  const result = copyPackage(finalDest, args.force)
  console.log("Kore Net Diag " + manifest.version + " (" + manifest.id + ")")
  console.log("pacote:", PKG_ROOT)
  console.log("destino:", finalDest)
  console.log("arquivos:", result.files.length, "| escritos:", result.written.length, "| inalterados:", result.unchanged.length, "| bytes:", result.bytes)
  for (const rel of result.written) console.log("  gravado   " + rel)
  for (const rel of result.unchanged) console.log("  inalterado " + rel)

  if (register) {
    const reg = registerPlugin(dirname(finalDest), manifest, args.force)
    console.log((reg.changed ? "registro atualizado: " : "registro inalterado: ") + reg.registryPath)
  } else {
    console.log("registro: ignorado (_installed.json nao alterado)")
  }
  console.log("ok")
}

try {
  main()
} catch (err) {
  console.error("install: " + (err && err.message ? err.message : String(err)))
  process.exit(1)
}
