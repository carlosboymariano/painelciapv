"use client";

import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { ChevronDown, Monitor, Moon, Sun } from "lucide-react";
import { ThemeProvider, useTheme } from "next-themes";

export function PanelTheme({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem storageKey="painel-3cia-tema">
      <BrowserThemeColor />
      {children}
    </ThemeProvider>
  );
}

function BrowserThemeColor() {
  const { resolvedTheme } = useTheme();
  useEffect(() => {
    if (!resolvedTheme) return;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", resolvedTheme === "dark" ? "#151c25" : "#ffffff");
  }, [resolvedTheme]);
  return null;
}

const subscribe = () => () => {};

export function ThemeSelect() {
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  const selected = mounted ? theme ?? "system" : "system";
  const Icon = selected === "dark" ? Moon : selected === "light" ? Sun : Monitor;

  return (
    <label className="relative inline-flex shrink-0 items-center">
      <span className="sr-only">Tema do painel</span>
      <Icon aria-hidden="true" className="pointer-events-none absolute left-2.5 size-4 text-slate-600" />
      <select
        value={selected}
        onChange={event => setTheme(event.target.value)}
        className="h-11 appearance-none rounded-md border border-slate-200 bg-card pl-8 pr-7 text-sm font-medium text-foreground outline-none hover:border-slate-400 focus-visible:ring-2 focus-visible:ring-ring"
      >
        <option value="system">Sistema</option>
        <option value="light">Claro</option>
        <option value="dark">Escuro</option>
      </select>
      <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-2 size-3.5 text-slate-600" />
    </label>
  );
}
