import { isArchiveManager } from "@/lib/archive-auth";
import { listArchiveOverrides, saveArchiveOverride } from "@/lib/archive-store";

export async function GET(request: Request) {
  if (!await isArchiveManager(request.headers)) return Response.json({ error: "Entre com a credencial gerencial." }, { status: 401, headers: { "Cache-Control": "no-store" } });
  try {
    return Response.json({ records: await listArchiveOverrides() }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return Response.json({ error: "Não foi possível acessar o banco de dados do arquivo." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}

export async function POST(request: Request) {
  if (!await isArchiveManager(request.headers)) return Response.json({ error: "Entre com a credencial gerencial." }, { status: 401, headers: { "Cache-Control": "no-store" } });
  try {
    const record = await saveArchiveOverride(await request.json());
    return Response.json({ record }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Não foi possível salvar o registro.";
    return Response.json({ error: message }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }
}
