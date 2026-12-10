import { listArchiveOverrides } from "@/lib/archive-store";

export async function GET(request: Request) {
  if (!request.headers.get("oai-authenticated-user-id")) return Response.json({ error: "Acesso autenticado necessário." }, { status: 401, headers: { "Cache-Control": "no-store" } });
  try {
    const records = await listArchiveOverrides();
    return Response.json({ records }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return Response.json({ error: "Não foi possível carregar as atualizações do arquivo." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
