import { format } from "date-fns";

export function formatCurrency(amount: number, currency = "INR"): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(amount);
}

/**
 * Formats a paise integer (as returned by the backend) as a currency string.
 * All backend monetary values are stored and transmitted as paise (integer).
 * Example: formatPaise(100000, "INR") -> "1,000.00"
 */
export function formatPaise(paise: number, currency = "INR"): string {
  return formatCurrency(paise / 100, currency);
}

export function formatPriceRange(range: { min: number; max: number }): string {
  const min = formatCurrency(range.min / 100);
  if (range.min === range.max) return min;
  return `From ${min}`;
}

export function formatDate(value: string): string {
  return format(new Date(value), "dd MMM yyyy, hh:mm a");
}

export function clampQuantity(value: number): number {
  if (value < 1) return 1;
  if (value > 20) return 20;
  return value;
}

export function maskEmail(email: string): string {
  const trimmed = email.trim().toLowerCase();
  const [localPart, domainPart] = trimmed.split("@");
  if (!localPart || !domainPart) return trimmed;

  const visibleLocal = localPart.slice(0, Math.min(2, localPart.length));
  const hiddenLocalLength = Math.max(localPart.length - visibleLocal.length, 2);
  const [domainName, tld] = domainPart.split(".");
  if (!domainName || !tld) {
    return `${visibleLocal}${"*".repeat(hiddenLocalLength)}@${domainPart}`;
  }

  const visibleDomain = domainName.slice(0, 1);
  const hiddenDomainLength = Math.max(domainName.length - visibleDomain.length, 2);
  return `${visibleLocal}${"*".repeat(hiddenLocalLength)}@${visibleDomain}${"*".repeat(hiddenDomainLength)}.${tld}`;
}
