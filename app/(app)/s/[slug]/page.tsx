import { notFound } from "next/navigation";
import { SectionView } from "@/components/section/SectionView";
import { getCurrentUser } from "@/lib/auth";
import { getSectionData } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function SectionPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = (await getCurrentUser())!;
  const data = await getSectionData(slug);
  if (!data) notFound();
  return (
    <SectionView
      section={data.section}
      categories={data.categories}
      items={data.items}
      orders={data.orders}
      isAdmin={user.role === "admin"}
      userName={user.displayName}
    />
  );
}
