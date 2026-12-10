import { changeArchivePassword } from "@/lib/archive-auth";

export async function POST(request: Request) {
  const input = await request.json().catch(() => null) as { currentPassword?: unknown; newPassword?: unknown } | null;
  const currentPassword = typeof input?.currentPassword === "string" ? input.currentPassword.slice(0, 256) : "";
  const newPassword = typeof input?.newPassword === "string" ? input.newPassword.slice(0, 256) : "";
  try {
    await changeArchivePassword(request.headers, currentPassword, newPassword);
    return Response.json({ changed: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Não foi possível alterar a senha." }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }
}
