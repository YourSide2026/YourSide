// Assumptions behind the borrowing calculator.
// These give a rough guide only. Ask your advisers to check them, and update
// them whenever lending rules or bank test rates change.
export const calculator = {
  // The borrowing estimate: income before tax times this number (RBNZ debt-to-income limits).
  // Kept simple on purpose. Some first home buyers can go above 6x with some lenders.
  dti: { ownerOccupier: 6, investor: 7 },

  // Minimum deposit for standard lending (RBNZ loan-to-value rules)
  minDeposit: { ownerOccupier: 0.2, investor: 0.3 },

  // Example interest rate for the repayment estimate (people can change it on the page)
  exampleRate: 0.05,
  loanTermYears: 30,
};
