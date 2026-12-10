import { SiteFooter, SiteHeader } from "@/components/site-shell";

import { MetricsDashboard } from "./metrics-dashboard";

export default function MetricsPage() {
  return (
    <main className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader title="Painel de métricas" sticky />
      <MetricsDashboard />
      <SiteFooter />
    </main>
  );
}
