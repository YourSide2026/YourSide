// Home loan interest rates shown on /interest-rates/.
//
// The figures live in rates.json, which is refreshed automatically every Monday morning by
// scripts/update-rates.mjs (run by .github/workflows/update-rates.yml) and published straight
// to the live site. Lenders that fail the safety checks keep their previous rates.
//
// To correct a rate by hand, edit rates.json: rates are in this order
// Floating, 6 months, 1 year, 18 months, 2 years, 3 years, 4 years, 5 years (null = not offered).
import data from './rates.json';

export type Lender = { name: string; url: string; rates: (number | null)[]; checked: string | null };

export const rates = {
  collected: data.collected as string | null, // YYYY-MM-DD, the day rates were last collected
  terms: ['Floating', '6 months', '1 year', '18 months', '2 years', '3 years', '4 years', '5 years'],
  lenders: data.lenders as Lender[],
};

// "1 December 2026"
export const formatDate = (iso: string) =>
  new Date(`${iso}T12:00:00+13:00`).toLocaleDateString('en-NZ', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Pacific/Auckland' });
