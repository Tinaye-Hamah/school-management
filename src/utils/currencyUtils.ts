/**
 * Currency utilities for Zimbabwean school accounting.
 * Supports USD (default), ZiG (Zimbabwe Gold), and Bond Notes.
 */

export type CurrencyCode = "USD" | "ZiG" | "BOND";

export interface CurrencyInfo {
  code: CurrencyCode;
  symbol: string;
  name: string;
  locale: string;
}

export const CURRENCIES: Record<CurrencyCode, CurrencyInfo> = {
  USD: { code: "USD", symbol: "US$", name: "US Dollar", locale: "en-US" },
  ZiG: { code: "ZiG", symbol: "ZiG", name: "Zimbabwe Gold", locale: "en-ZW" },
  BOND: { code: "BOND", symbol: "BOND$", name: "Bond Notes", locale: "en-ZW" },
};

export const DEFAULT_CURRENCY: CurrencyCode = "USD";

export function formatCurrency(amount: number, currency: CurrencyCode = "USD"): string {
  const info = CURRENCIES[currency] || CURRENCIES.USD;
  return `${info.symbol}${amount.toFixed(2)}`;
}

export function getCurrencySymbol(currency: CurrencyCode = "USD"): string {
  return CURRENCIES[currency]?.symbol || "US$";
}

export const PAYMENT_METHODS = [
  { value: "cash", label: "Cash" },
  { value: "bank_transfer", label: "Bank Transfer" },
  { value: "bank_deposit", label: "Bank Deposit" },
  { value: "ecocash", label: "EcoCash" },
  { value: "onemoney", label: "OneMoney" },
  { value: "innbucks", label: "InnBucks" },
  { value: "telecash", label: "TeleCash" },
  { value: "zipit", label: "ZIPIT" },
  { value: "mukuru", label: "Mukuru" },
  { value: "pos", label: "POS (Point of Sale)" },
  { value: "cheque", label: "Cheque" },
  { value: "zig_cash", label: "ZiG Cash" },
  { value: "mobile_money", label: "Mobile Money (Other)" },
] as const;

export const EXPENSE_PAYMENT_METHODS = [
  { value: "cash", label: "Cash" },
  { value: "bank_transfer", label: "Bank Transfer" },
  { value: "cheque", label: "Cheque" },
  { value: "ecocash", label: "EcoCash" },
  { value: "onemoney", label: "OneMoney" },
  { value: "innbucks", label: "InnBucks" },
  { value: "telecash", label: "TeleCash" },
  { value: "zipit", label: "ZIPIT" },
  { value: "pos", label: "POS" },
  { value: "mobile_money", label: "Mobile Money (Other)" },
] as const;

/**
 * Zimbabwe school level classifications.
 * Covers ECD through Upper Secondary (Form 5-6 / A-Level).
 */
export const SCHOOL_LEVELS = [
  { value: "all", label: "All Students" },
  { value: "ecd", label: "ECD (Early Childhood)" },
  { value: "ecd_a", label: "ECD A" },
  { value: "ecd_b", label: "ECD B" },
  { value: "infant", label: "Infant (Grade 1-2)" },
  { value: "junior", label: "Junior (Grade 3-7)" },
  { value: "secondary", label: "Secondary (Form 1-4)" },
  { value: "upper_secondary", label: "Upper Secondary (Form 5-6)" },
  { value: "boarding", label: "Boarding Students" },
  { value: "day", label: "Day Scholars" },
  { value: "new", label: "New Students Only" },
] as const;

export const INCOME_TYPES = [
  { value: "boarding", label: "Boarding Fees" },
  { value: "transport", label: "Transport Fees" },
  { value: "registration", label: "Registration Fees" },
  { value: "examination", label: "Examination Fees" },
  { value: "zimsec", label: "ZIMSEC Fees" },
  { value: "library", label: "Library Fees" },
  { value: "computer", label: "Computer Lab Fees" },
  { value: "sports", label: "Sports Levy" },
  { value: "development", label: "Development Levy" },
  { value: "uniform", label: "Uniform Sales" },
  { value: "rental", label: "Rental Income" },
  { value: "donation", label: "Donation" },
  { value: "fundraising", label: "Fundraising" },
  { value: "fine", label: "Fine/Penalty" },
  { value: "tuckshop", label: "Tuckshop Income" },
  { value: "other", label: "Other" },
] as const;

export const FEE_FREQUENCIES = [
  { value: "once", label: "Once-off" },
  { value: "monthly", label: "Monthly" },
  { value: "term", label: "Per Term" },
  { value: "annual", label: "Annual" },
] as const;
