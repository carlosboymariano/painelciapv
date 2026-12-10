import { Activity, Archive, ClipboardCheck, MapPinned } from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/site-shell";

const tools = [
  {
    title: "Georreferenciamento de Vistorias de Fiscalização",
    description: "Mapa e registros das vistorias de fiscalização.",
    href: "/georreferenciamento",
    icon: MapPinned,
    color: "bg-teal-50 text-teal-800",
  },
  {
    title: "Painel de Métricas",
    description: "Produção e metas por unidade.",
    href: "/metricas",
    icon: Activity,
    color: "bg-panel-tint text-panel-accent",
  },
  {
    title: "Guia de Vistoria",
    description: "Listas de verificação para uso em campo.",
    href: "/guia",
    icon: ClipboardCheck,
    color: "bg-indigo-50 text-indigo-800",
  },
  {
    title: "Acervo Físico",
    description: "Consulta a projetos arquivados e documentos digitalizados.",
    href: "/arquivo",
    icon: Archive,
    color: "bg-rose-50 text-rose-800",
  },
];

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader title="Painel Gerencial da 3ª CIA PV" showHomeButton={false} />

      <nav
        className="mx-auto grid w-full max-w-5xl flex-1 content-center gap-3 px-4 py-6 sm:grid-cols-2 sm:gap-4 sm:px-6 sm:py-10"
        aria-label="Acessos do painel"
      >
        {tools.map(({ title, description, href, icon: Icon, color }) => (
          <a
            key={href}
            href={href}
            className="flex min-h-22 items-center gap-4 rounded-lg border border-slate-200 bg-card px-4 py-3.5 text-foreground transition-colors hover:border-panel-line hover:bg-panel-tint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:min-h-36 sm:flex-col sm:items-start sm:px-5 sm:py-4"
          >
            <span className={`grid size-10 shrink-0 place-items-center rounded-md sm:size-11 ${color}`}>
              <Icon className="size-5" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block text-base font-semibold leading-snug tracking-tight sm:text-lg">{title}</span>
              <span className="mt-1 hidden text-sm leading-5 text-slate-600 sm:block">{description}</span>
            </span>
          </a>
        ))}
      </nav>
      <details className="mx-auto mb-5 w-[calc(100%-2rem)] max-w-5xl rounded-lg border border-slate-200 bg-card px-4 sm:w-[calc(100%-3rem)]">
        <summary className="min-h-11 cursor-pointer py-2.5 font-semibold text-panel-accent">Instalar no celular ou tablet</summary>
        <div className="space-y-2 border-t border-slate-100 py-3 text-sm text-slate-700">
          <p><strong>Android:</strong> no Chrome, abra o menu ⋮ e toque em <strong>Instalar app</strong> ou <strong>Adicionar à tela inicial</strong>.</p>
          <p><strong>iPhone ou iPad:</strong> no Safari, toque em <strong>Compartilhar</strong>, depois em <strong>Adicionar à Tela de Início</strong>. Ative <strong>Abrir como App da Web</strong> se a opção aparecer.</p>
        </div>
      </details>
      <SiteFooter />
    </main>
  );
}
