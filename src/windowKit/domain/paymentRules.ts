// AD_Reference_ID of iDempiere's payment rules (_Payment Rule).
export const PAYMENT_RULES = 195;

// The rules a document can't have, as `MPaymentLookup`: Direct Debit when buying, Direct Deposit when selling.
export const paymentRulesLeftOut = (selling: boolean): string[] => [selling ? "T" : "D"];
