import TransactionLookup from "@/components/TransactionLookup";

export default async function ThankYouPage({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  const { order } = await searchParams;
  return <TransactionLookup initialCode={typeof order === "string" ? order.slice(0, 64) : ""} showForm={false} />;
}
