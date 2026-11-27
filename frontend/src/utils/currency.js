/**
 * Standardized Currency Formatting Utility for Hire-Helper
 * Formats numbers into Indian Rupee (INR - ₹) representation.
 */

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

/**
 * Format an amount in INR (₹).
 * @param {number|string|null|undefined} amount 
 * @returns {string} Formatted string, e.g. "₹1,500" or "₹100"
 */
export function formatINR(amount) {
  if (amount === undefined || amount === null || amount === '') {
    return '₹0';
  }
  const num = Number(amount);
  if (isNaN(num)) {
    return '₹0';
  }
  return inrFormatter.format(num);
}

export default formatINR;
