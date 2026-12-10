self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || request.mode !== "navigate" || new URL(request.url).origin !== self.location.origin) return;

  event.respondWith(fetch(request).catch(() => new Response(`<!doctype html>
<html lang="pt-BR">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Painel da 3ª CIA PV</title>
<style>
body{margin:0;background:#f5f3ee;color:#252e32;font:1rem system-ui,sans-serif;padding:1rem}
main{max-width:30rem;margin:3rem auto;background:white;padding:1.5rem;border-radius:1rem}
a{display:inline-flex;align-items:center;font-weight:700;background:#a84d0c;color:white;border-radius:.5rem;min-height:44px;padding:0 1rem;text-decoration:none}
</style>
<main>
<h1>Sem conexão</h1>
<p>Conecte-se à internet para abrir o Painel da 3ª CIA PV.</p>
<a href="">Tentar novamente</a>
</main>
</html>`, {
    status: 503,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  })));
});
