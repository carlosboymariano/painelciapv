export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("query")?.trim();
  if (!query) {
    return Response.json({ error: "Informe um endereço." }, { status: 400 });
  }

  try {
    const url = new URL("https://nominatim.openstreetmap.org/search");
    url.searchParams.set("q", `${query}, Minas Gerais, Brasil`);
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("limit", "5");
    url.searchParams.set("addressdetails", "1");
    const response = await fetch(url, {
      headers: {
        "User-Agent": "ControleVistorias3Cia/1.0 (internal operational tool)",
        "Accept-Language": "pt-BR,pt;q=0.9",
      },
    });
    if (!response.ok) throw new Error("geocoder unavailable");
    const results = (await response.json()) as Array<Record<string, unknown>>;
    return Response.json({ results });
  } catch {
    return Response.json(
      { error: "Não foi possível localizar o endereço agora." },
      { status: 502 },
    );
  }
}
