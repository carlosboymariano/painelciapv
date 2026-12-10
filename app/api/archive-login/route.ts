import { archiveSessionCookie, clearArchiveSessionCookie, createArchiveSession, verifyArchiveLogin } from "@/lib/archive-auth";

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (origin && host && new URL(origin).host !== host) return Response.json({ error: "Origem inválida." }, { status: 403 });
  const input = await request.json().catch(() => null) as { login?: unknown; password?: unknown } | null;
  const login = typeof input?.login === "string" ? input.login.slice(0, 80) : "";
  const password = typeof input?.password === "string" ? input.password.slice(0, 256) : "";
  if (!login || !password || !await verifyArchiveLogin(login, password)) return Response.json({ error: "Login ou senha inválidos." }, { status: 401 });
  const token = await createArchiveSession(login.trim());
  return Response.json({ authenticated: true }, { headers: { "Cache-Control": "no-store", "Set-Cookie": archiveSessionCookie(token) } });
}

export async function DELETE() {
  return Response.json({ authenticated: false }, { headers: { "Cache-Control": "no-store", "Set-Cookie": clearArchiveSessionCookie() } });
}
