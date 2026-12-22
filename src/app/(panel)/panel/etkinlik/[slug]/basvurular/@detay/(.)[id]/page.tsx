import Sheet from "@/components/panel/Sheet";
import ReviewDetail from "../../ReviewDetail";

export const dynamic = "force-dynamic";

/** Listeden tıklanınca aday, listenin üstünde sağdan açılır. Adres aynıdır; yenilenince tam sayfa gelir. */
export default async function ApplicationSheet({ params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = await params;
  return <Sheet label="Aday ayrıntısı"><ReviewDetail slug={slug} id={id} inSheet /></Sheet>;
}
