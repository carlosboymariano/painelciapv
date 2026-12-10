import { env } from "cloudflare:workers";

const COOKIE = "__Host-archive_manager_session";
const SESSION_SECONDS = 8 * 60 * 60;
type ArchiveSecrets = { ARCHIVE_ADMIN_LOGIN?: string; ARCHIVE_ADMIN_PASSWORD_HASH?: string; ARCHIVE_ADMIN_PASSWORD_SALT?: string; ARCHIVE_ADMIN_PASSWORD_VERSION?: string; ARCHIVE_ADMIN_CREDENTIALS_JSON?: string; ARCHIVE_SESSION_SECRET?: string };
type AdminCredential = { login: string; password_salt: string; password_hash: string; seed_version: string };

function secrets() { return env as unknown as ArchiveSecrets; }
function bytesToB64Url(bytes: Uint8Array) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
function b64UrlToBytes(value: string) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(normalized + "=".repeat((4 - normalized.length % 4) % 4));
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}
async function passwordHash(password: string, saltText: string) {
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: b64UrlToBytes(saltText), iterations: 100000, hash: "SHA-256" }, material, 256);
  return new Uint8Array(bits);
}
function configuredCredentials() {
  const config = secrets();
  const configured: AdminCredential[] = [];
  if (config.ARCHIVE_ADMIN_LOGIN && config.ARCHIVE_ADMIN_PASSWORD_HASH && config.ARCHIVE_ADMIN_PASSWORD_SALT) configured.push({ login: config.ARCHIVE_ADMIN_LOGIN.trim(), password_salt: config.ARCHIVE_ADMIN_PASSWORD_SALT, password_hash: config.ARCHIVE_ADMIN_PASSWORD_HASH, seed_version: config.ARCHIVE_ADMIN_PASSWORD_VERSION || "1" });
  if (config.ARCHIVE_ADMIN_CREDENTIALS_JSON) {
    try {
      const extra = JSON.parse(config.ARCHIVE_ADMIN_CREDENTIALS_JSON) as Array<{ login?: unknown; salt?: unknown; hash?: unknown; version?: unknown }>;
      for (const item of extra) if (typeof item.login === "string" && typeof item.salt === "string" && typeof item.hash === "string") configured.push({ login: item.login.trim(), password_salt: item.salt, password_hash: item.hash, seed_version: typeof item.version === "string" ? item.version : "1" });
    } catch { /* Invalid optional credential configuration is ignored; existing accounts remain available. */ }
  }
  return [...new Map(configured.filter((entry) => entry.login).map((entry) => [entry.login, entry])).values()];
}
async function seedConfiguredCredentials() {
  if (!env.DB) return;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS archive_admin_auth (login TEXT PRIMARY KEY NOT NULL, password_salt TEXT NOT NULL, password_hash TEXT NOT NULL, seed_version TEXT NOT NULL DEFAULT '1', updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)").run();
  try { await env.DB.prepare("ALTER TABLE archive_admin_auth ADD COLUMN seed_version TEXT NOT NULL DEFAULT '1'").run(); } catch { /* Existing table already has the version column. */ }
  for (const configured of configuredCredentials()) {
    await env.DB.prepare("INSERT OR IGNORE INTO archive_admin_auth (login, password_salt, password_hash, seed_version) VALUES (?, ?, ?, ?)").bind(configured.login, configured.password_salt, configured.password_hash, configured.seed_version).run();
    const current = await env.DB.prepare("SELECT seed_version FROM archive_admin_auth WHERE login = ?").bind(configured.login).first<{ seed_version: string }>();
    if (current && current.seed_version !== "custom" && current.seed_version !== configured.seed_version) {
      await env.DB.prepare("UPDATE archive_admin_auth SET password_salt = ?, password_hash = ?, seed_version = ?, updated_at = CURRENT_TIMESTAMP WHERE login = ?").bind(configured.password_salt, configured.password_hash, configured.seed_version, configured.login).run();
    }
  }
}
async function storedCredentials(login: string) {
  if (!env.DB) return null;
  await seedConfiguredCredentials();
  return env.DB.prepare("SELECT login, password_salt, password_hash, seed_version FROM archive_admin_auth WHERE login = ?").bind(login).first<AdminCredential>();
}
function constantTimeEqual(a: Uint8Array, b: Uint8Array) {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let i = 0; i < a.length; i++) difference |= a[i] ^ b[i];
  return difference === 0;
}
async function sign(payload: string, secret: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return bytesToB64Url(new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload))));
}

export function archiveSessionCookie(token: string, maxAge = SESSION_SECONDS) {
  return `${COOKIE}=${token}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Strict`;
}

export async function verifyArchiveLogin(login: string, password: string) {
  const normalizedLogin = login.trim();
  if (!normalizedLogin) return false;
  const current = await storedCredentials(normalizedLogin);
  if (!current) return false;
  const candidate = await passwordHash(password, current.password_salt);
  return constantTimeEqual(candidate, b64UrlToBytes(current.password_hash));
}

export async function createArchiveSession(login: string) {
  const secret = secrets().ARCHIVE_SESSION_SECRET;
  if (!secret) throw new Error("Credencial gerencial não configurada.");
  const payload = bytesToB64Url(new TextEncoder().encode(JSON.stringify({ sub: login, exp: Math.floor(Date.now() / 1000) + SESSION_SECONDS })));
  return `${payload}.${await sign(payload, secret)}`;
}

async function archiveSessionLogin(headers: Headers) {
  const config = secrets();
  if (!config.ARCHIVE_SESSION_SECRET) return null;
  const cookie = headers.get("cookie")?.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${COOKIE}=`));
  const token = cookie?.slice(COOKIE.length + 1) || "";
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra) return null;
  try {
    if (!constantTimeEqual(b64UrlToBytes(signature), b64UrlToBytes(await sign(payload, config.ARCHIVE_SESSION_SECRET)))) return null;
    const data = JSON.parse(new TextDecoder().decode(b64UrlToBytes(payload))) as { sub?: string; exp?: number };
    if (!data.sub || Number(data.exp) <= Math.floor(Date.now() / 1000)) return null;
    return await storedCredentials(data.sub) ? data.sub : null;
  } catch { return null; }
}

export async function isArchiveManager(headers: Headers) {
  return Boolean(await archiveSessionLogin(headers));
}

export async function changeArchivePassword(headers: Headers, currentPassword: string, newPassword: string) {
  const login = await archiveSessionLogin(headers);
  if (!login) throw new Error("Entre com a credencial gerencial novamente.");
  if (newPassword.length < 12) throw new Error("A nova senha deve ter pelo menos 12 caracteres.");
  if (newPassword.length > 256) throw new Error("A nova senha excede o limite permitido.");
  if (!await verifyArchiveLogin(login, currentPassword)) throw new Error("A senha atual não confere.");
  if (!env.DB) throw new Error("Banco de autenticação indisponível.");
  const salt = crypto.getRandomValues(new Uint8Array(24));
  const saltText = bytesToB64Url(salt);
  const hashText = bytesToB64Url(await passwordHash(newPassword, saltText));
  await env.DB.prepare("UPDATE archive_admin_auth SET password_salt = ?, password_hash = ?, seed_version = 'custom', updated_at = CURRENT_TIMESTAMP WHERE login = ?").bind(saltText, hashText, login).run();
}

export function clearArchiveSessionCookie() { return archiveSessionCookie("", 0); }
