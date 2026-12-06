import { CURRENCY } from "@nestly/shared";

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat(CURRENCY.locale, {
    style: "currency",
    currency: CURRENCY.code,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatBudgetRange(min: number, max: number): string {
  return `${formatCurrency(min)} – ${formatCurrency(max)} / month`;
}

export function formatDate(iso: string | Date): string {
  const date = typeof iso === "string" ? new Date(iso) : iso;
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function toDateInputValue(iso: string | null | undefined): string {
  if (!iso) {
    const inTwoWeeks = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
    return inTwoWeeks.toISOString().slice(0, 10);
  }
  return new Date(iso).toISOString().slice(0, 10);
}
