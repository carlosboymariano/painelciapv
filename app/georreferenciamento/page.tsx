import { SiteFooter, SiteHeader } from "@/components/site-shell";
import { inspectionViews } from "./views";

export default function GeorreferenciamentoHome() {
  return (
    <main className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader title="Georreferenciamento de vistorias" />
      <nav aria-label="Consultas de fiscalização" className="mx-auto grid w-full max-w-3xl flex-1 auto-rows-fr content-center gap-3 px-4 py-6 sm:gap-4 sm:px-6 sm:py-10">
        {inspectionViews.map(({ slug, title, icon: Icon, color }) => (
          <a key={slug} href={`/georreferenciamento/${slug}`} className="flex min-h-20 items-center gap-4 rounded-xl border border-slate-200 bg-card px-4 py-3 text-base font-bold leading-6 shadow-sm transition-colors hover:border-panel-line hover:bg-panel-tint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a84d0c] sm:min-h-24 sm:gap-5 sm:px-6 sm:text-lg">
            <span className={`grid size-11 shrink-0 place-items-center rounded-lg sm:size-12 ${color}`}><Icon className="size-5" aria-hidden="true" /></span>
            {title}
          </a>
        ))}
      </nav>
      <SiteFooter />
    </main>
  );
}
