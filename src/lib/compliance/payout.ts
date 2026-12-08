import type { PayoutChannelId } from "../types";
import { round2 } from "./gst";

/**
 * Cost model for receiving a foreign payment into an Indian bank account.
 * Rates are ILLUSTRATIVE defaults: providers change pricing often, so the UI
 * lets users override every number with what they actually pay.
 */
export interface PayoutChannel {
  id: PayoutChannelId;
  name: string;
  /** Flat fee deducted in the invoice currency before conversion. */
  fixedFee: number;
  /** Percentage fee on the received amount (0.01 = 1%). */
  percentFee: number;
  /** FX markup over the mid-market rate (0.02 = 2%). */
  fxMarkup: number;
  /** Flat INR charges after conversion (bank charges incl. GST). */
  inrCharges: number;
  issuesFira: boolean;
}

export const DEFAULT_CHANNELS: PayoutChannel[] = [
  {
    id: "swift",
    name: "Bank SWIFT wire",
    fixedFee: 25,
    percentFee: 0,
    fxMarkup: 0.015,
    inrCharges: 500,
    issuesFira: true,
  },
  { id: "wise", name: "Wise", fixedFee: 0, percentFee: 0.006, fxMarkup: 0, inrCharges: 0, issuesFira: true },
  {
    id: "payoneer",
    name: "Payoneer",
    fixedFee: 0,
    percentFee: 0,
    fxMarkup: 0.02,
    inrCharges: 0,
    issuesFira: true,
  },
  {
    id: "paypal",
    name: "PayPal",
    fixedFee: 0.3,
    percentFee: 0.044,
    fxMarkup: 0.03,
    inrCharges: 0,
    issuesFira: true,
  },
  { id: "skydo", name: "Skydo", fixedFee: 19, percentFee: 0, fxMarkup: 0, inrCharges: 0, issuesFira: true },
];

export interface PayoutQuote {
  channel: PayoutChannel;
  netInr: number;
  costInr: number;
  costPct: number;
  effectiveRate: number;
}

export function quoteChannel(amount: number, midRate: number, channel: PayoutChannel): PayoutQuote {
  if (!(amount > 0) || !(midRate > 0)) {
    return { channel, netInr: 0, costInr: 0, costPct: 0, effectiveRate: 0 };
  }
  const afterFees = Math.max(0, amount - channel.fixedFee) * (1 - channel.percentFee);
  const netInr = Math.max(0, round2(afterFees * midRate * (1 - channel.fxMarkup) - channel.inrCharges));
  const grossInr = amount * midRate;
  const costInr = round2(grossInr - netInr);
  return {
    channel,
    netInr,
    costInr,
    costPct: round2((costInr / grossInr) * 100),
    effectiveRate: round2(netInr / amount),
  };
}

/** Quotes for every channel, best (highest net INR) first. */
export function compareChannels(
  amount: number,
  midRate: number,
  channels: PayoutChannel[] = DEFAULT_CHANNELS,
): PayoutQuote[] {
  return channels.map((c) => quoteChannel(amount, midRate, c)).sort((a, b) => b.netInr - a.netInr);
}
