"use client";

import TransactionLookup from "@/components/TransactionLookup";

export default function AccountStatusPage() {
  return (
    <div className="space-y-6">
      {/* Tambahkan isEmbedded={true} agar lebarnya menyesuaikan layout dashboard */}
      <TransactionLookup initialCode="" showForm={true} isEmbedded={true} />
    </div>
  );
}