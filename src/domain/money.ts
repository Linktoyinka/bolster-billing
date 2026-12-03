import type { BasisPoints, Cents } from './types';

const CAD = new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD' });

export function formatMoney(cents: Cents): string {
  return CAD.format(cents / 100);
}

/** Share of an amount, rounded half away from zero to the cent. */
export function percentOf(amount: Cents, bp: BasisPoints): Cents {
  const exact = (amount * bp) / 10_000;
  return Math.sign(exact) * Math.round(Math.abs(exact));
}

export function formatPercent(bp: BasisPoints): string {
  const value = bp / 100;
  return `${Number.isInteger(value) ? value : value.toFixed(1)}%`;
}

/** Parses "1,234.50" or "$1234.5" into cents; null if it is not a number. */
export function parseMoney(input: string): Cents | null {
  const cleaned = input.replace(/[$,\s]/g, '');
  if (!/^-?\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  return Math.round(Number(cleaned) * 100);
}

export const sum = (values: Cents[]): Cents => values.reduce((a, b) => a + b, 0);
