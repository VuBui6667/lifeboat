import { Suspense } from "react";
import { InvoiceView } from "./InvoiceView";

export default function InvoicePage() {
  return (
    <Suspense fallback={<main className="shell"><p className="empty">Reading the invoice from Aevum…</p></main>}>
      <InvoiceView />
    </Suspense>
  );
}
