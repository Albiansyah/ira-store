import type { Metadata } from "next";
import TransactionLookup from "@/components/TransactionLookup";

export const metadata: Metadata = { title: "Cek transaksi" };
export default async function StatusPage({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  const { order } = await searchParams;
  return <TransactionLookup initialCode={typeof order === "string" ? order.slice(0, 64) : ""} />;
}
