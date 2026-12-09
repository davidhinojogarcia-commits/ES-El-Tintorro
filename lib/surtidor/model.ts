export type Member = { unpriced?:number; id: string; name: string; active: number; used: number; cost: number; draws: number };
export type Tank = { cycleNumber:number; cycleStart:number|null; cycleOpening:number|null; lastBalanceEvent:string; lastMovement:string; station:string; capacity: number; opening: number; price: number; stock: number; meter: number | null; used: number; loads: number; draws: number; started: number; viewerOwner: string };
export type Movement = { revision?: number; id: string; kind: "draw" | "fill"; personId: string; name: string; ml: number; price: number | null; cents: number | null; created: number };
export type Cursor = { time: number; id: string };
export type BalanceEvent = { id:string; cycle:number; start:number|null; at:number; opening:number|null; stockBefore:number; stockAfter:number; capacityBefore:number; capacityAfter:number; meter:number|null; usedBefore:number; usedAfter:number; drawsBefore:number; price:number; closes:boolean; reason:'balance'|'manual' };
export type Period = {number:number;start:number|null;end:number|null;opening:number|null};
export type RecordedTotals = { used:number; cost:number; draws:number; unpriced:number };
export type View = { period:Period; recordedTotals:RecordedTotals; station?:string; role: "guest" | "owner" | "member"; me: string | null; display: string; tank: Tank | null; members: Member[]; movements: Movement[]; next: Cursor | null };
export const FIRST_CAPACITY_L = 1000;
export const MAX_VOLUME_ML = 1_000_000_000;
export const MAX_PRICE_MILLS = 100_000;
export const EMPTY: View = { period:{number:1,start:null,end:null,opening:null}, recordedTotals:{used:0,cost:0,draws:0,unpriced:0}, role: "guest", me: null, display: "", tank: null, members: [], movements: [], next: null };
const currency = new Intl.NumberFormat("es-ES", {style: "currency", currency: "EUR"});
export const euro = (cents: number) => currency.format(cents / 100);
const number = new Intl.NumberFormat("es-ES", {maximumFractionDigits: 3, useGrouping: "always"});
const decimal = new Intl.NumberFormat("es-ES", {minimumFractionDigits: 2, maximumFractionDigits: 3});
export const litres = (ml: number) => number.format(ml / 1000);
export const unitPrice = (mills: number) => decimal.format(mills / 1000);
export const amountCents = (ml: number, mills: number) => Math.floor((ml * mills + 5_000) / 10_000);
export function milli(raw: string): number | null {
  const clean = raw.trim().replace(",", ".");
  if (!/^\d{1,7}(\.\d{1,3})?$/.test(clean)) return null;
  const [whole, fraction = ""] = clean.split(".");
  return Number(whole) * 1000 + Number(fraction.padEnd(3, "0"));
}
const shortDate = new Intl.DateTimeFormat("es-ES", {timeZone:"Europe/Madrid",day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"});
const longDate = new Intl.DateTimeFormat("es-ES", {timeZone:"Europe/Madrid",day:"numeric",month:"long",year:"numeric",hour:"2-digit",minute:"2-digit"});
export function localDate(ts: number, long = false) {
  return (long?longDate:shortDate).format(ts);
}
