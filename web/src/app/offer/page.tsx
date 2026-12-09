import { Suspense } from "react";
import { OfferView } from "./OfferView";

export default function OfferPage() {
  return (
    <Suspense fallback={<main className="shell"><p className="empty">Reading the offer from Aevum…</p></main>}>
      <OfferView />
    </Suspense>
  );
}
