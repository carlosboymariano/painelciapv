import { AlertTriangle, CheckCircle2, ClipboardCheck, Search } from "lucide-react";

export const inspectionViews = [
  { slug: "vistorias", title: "Vistorias de fiscalização", icon: ClipboardCheck, color: "bg-orange-100 text-orange-800" },
  { slug: "autuadas", title: "Edificações autuadas", icon: AlertTriangle, color: "bg-red-100 text-red-800" },
  { slug: "liberadas", title: "Edificações liberadas", icon: CheckCircle2, color: "bg-emerald-100 text-emerald-800" },
  { slug: "buscas", title: "Buscas", icon: Search, color: "bg-indigo-100 text-indigo-800" },
] as const;

export type InspectionView = typeof inspectionViews[number]["slug"];
