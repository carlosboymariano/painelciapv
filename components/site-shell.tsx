import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { ThemeSelect } from "./panel-theme";

export function SiteHeader({ title, showHomeButton = true, sticky = false, actions }: { title: string; showHomeButton?: boolean; sticky?: boolean; actions?: ReactNode }) {
  return (
    <header className={`border-t-[3px] border-t-[#ef7d22] border-b border-b-slate-200 bg-card text-foreground${sticky ? " sticky top-0 z-30" : ""}`}>
      <div className="mx-auto grid max-w-7xl grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2.5 gap-y-2 px-3 py-3.5 sm:gap-x-4 sm:px-6 sm:py-4 lg:px-8">
        <img src="/cbmmg-brasao.webp" alt="Brasão do Corpo de Bombeiros Militar de Minas Gerais" width={48} height={48} className="size-9 shrink-0 rounded-full object-contain sm:size-12" />
        <div className="min-w-0">
          <h1 className="text-sm font-semibold leading-5 tracking-tight sm:text-xl sm:leading-7">{title}</h1>
          {showHomeButton ? (
            <a href="/" className="mt-1 inline-flex min-h-4 items-center gap-1 text-xs font-medium leading-4 text-slate-600 hover:text-panel-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
              <ArrowLeft className="size-3" aria-hidden="true" />Voltar ao início
            </a>
          ) : (
            <p className="mt-1 text-xs leading-4 text-slate-600">6º BBM · Governador Valadares/MG</p>
          )}
        </div>
        <ThemeSelect />
        {actions ? <div className="col-start-2 col-span-2 justify-self-end">{actions}</div> : null}
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-slate-200 bg-card px-4 py-4 text-xs text-slate-600 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">3ª Companhia de Prevenção e Combate a Incêndio e Pânico · 6º BBM · Governador Valadares/MG · SGT Mariano</div>
    </footer>
  );
}
