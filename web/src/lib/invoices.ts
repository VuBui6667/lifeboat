"use client";

import type { Address } from "viem";
import { useReadContract } from "wagmi";
import { invoicesAbi } from "@aevum-kit/aevum";
import { useContracts, type Offer } from "./lifeboat";

export const INVOICE_STATE = ["None", "Waiting", "Paid", "Lapsed"] as const;
export type InvoiceState = (typeof INVOICE_STATE)[number];

export type Invoice = {
  id: bigint;
  merchant: Address;
  state: InvoiceState;
  reservation: number;
  offerId: bigint;
  payout: bigint;
  memo: string;
};

/** One invoice, read from the Invoices contract. */
export function useInvoice(id: bigint | undefined) {
  const { invoices, chainId } = useContracts();
  const q = useReadContract({
    address: invoices,
    abi: invoicesAbi,
    functionName: "invoice",
    args: [id ?? 0n],
    chainId,
    query: { enabled: Boolean(invoices) && id !== undefined, refetchInterval: 10_000 },
  });
  const r = q.data;
  const invoice: Invoice | undefined =
    r && id !== undefined && r.state !== 0
      ? { id, merchant: r.merchant, state: INVOICE_STATE[r.state] ?? "None", reservation: r.reservation, offerId: r.offerId, payout: r.payout, memo: r.memo }
      : undefined;
  return { invoice, isLoading: q.isLoading, failed: q.isError, refetch: q.refetch };
}

/**
 * Where an invoice really stands, from the invoice and its offer. The contract only learns the outcome
 * when someone calls `settle`, so a paid or lapsed invoice can still say Waiting on chain.
 */
export function invoiceStage(invoice: Invoice, offer: Offer | undefined) {
  if (invoice.state === "Paid") return "paid" as const;
  if (invoice.state === "Lapsed" || !offer) return invoice.state === "Lapsed" ? ("lapsed" as const) : ("loading" as const);
  const ours = offer.reservations === invoice.reservation;
  if (ours && offer.status === "Reserved") return "waiting" as const;
  if (ours && offer.status === "Filled") return "proven" as const; // tUSD8 is in the contract; settle hands it over
  return "lapsed" as const;
}
