import { notFound } from "next/navigation";
import InspectionWorkspace from "../inspection-workspace";
import { inspectionViews } from "../views";

export default async function InspectionViewPage({ params }: { params: Promise<{ view: string }> }) {
  const { view } = await params;
  const option = inspectionViews.find(({ slug }) => slug === view);
  if (!option) notFound();
  return <InspectionWorkspace key={option.slug} view={option.slug} />;
}
