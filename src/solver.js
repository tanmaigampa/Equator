/**
 * Equator — RD Reverse-Solver Engine
 *
 * Simple Interest RD formula:
 *   M = (D × n) + D × [n(n+1) / (2×12)] × (R/100)
 *
 * Rearranged:
 *   M = D·n + D·n(n+1)·R / 2400
 */

/**
 * Solve for Maturity Amount (M)
 * @param {number} D - Monthly Deposit
 * @param {number} n - Tenure in months
 * @param {number} R - Annual Interest Rate (%)
 * @returns {{ maturity: number, principal: number, interest: number }}
 */
export function solveForMaturity(D, n, R) {
  const principal = D * n;
  const interest = D * (n * (n + 1)) / 2400 * R;
  const maturity = principal + interest;
  return {
    maturity: round2(maturity),
    principal: round2(principal),
    interest: round2(interest),
  };
}

/**
 * Solve for Monthly Deposit (D)
 * D = M / [ n + n(n+1)·R / 2400 ]
 * @param {number} M - Maturity Amount
 * @param {number} n - Tenure in months
 * @param {number} R - Annual Interest Rate (%)
 * @returns {{ deposit: number, principal: number, interest: number }}
 */
export function solveForDeposit(M, n, R) {
  const denominator = n + (n * (n + 1) * R) / 2400;
  if (denominator === 0) return null;
  const D = M / denominator;
  const principal = D * n;
  const interest = M - principal;
  return {
    deposit: round2(D),
    principal: round2(principal),
    interest: round2(interest),
  };
}

/**
 * Solve for Interest Rate (R)
 * R = (M - D·n) × 2400 / [ D·n(n+1) ]
 * @param {number} M - Maturity Amount
 * @param {number} D - Monthly Deposit
 * @param {number} n - Tenure in months
 * @returns {{ rate: number, principal: number, interest: number } | null}
 */
export function solveForRate(M, D, n) {
  const principal = D * n;
  if (M <= principal) return null; // Interest must be positive
  const denominator = D * n * (n + 1);
  if (denominator === 0) return null;
  const R = ((M - principal) * 2400) / denominator;
  const interest = M - principal;
  return {
    rate: round2(R),
    principal: round2(principal),
    interest: round2(interest),
  };
}

/**
 * Solve for Tenure (n) — quadratic equation
 * a·n² + b·n + c = 0
 *   a = D·R / 2400
 *   b = D + D·R / 2400
 *   c = -M
 * n = (-b + √(b²-4ac)) / 2a   (positive root only)
 * @param {number} M - Maturity Amount
 * @param {number} D - Monthly Deposit
 * @param {number} R - Annual Interest Rate (%)
 * @returns {{ tenure: number, principal: number, interest: number } | null}
 */
export function solveForTenure(M, D, R) {
  const a = (D * R) / 2400;
  const b = D + (D * R) / 2400;
  const c = -M;

  // If rate is zero, it reduces to D·n = M → n = M / D
  if (a === 0) {
    if (D === 0) return null;
    const n = Math.round(M / D);
    const principal = D * n;
    return {
      tenure: n,
      principal: round2(principal),
      interest: round2(M - principal),
    };
  }

  const discriminant = b * b - 4 * a * c;
  if (discriminant < 0) return null;

  const n = (-b + Math.sqrt(discriminant)) / (2 * a);
  if (n <= 0) return null;

  const nRounded = Math.round(n);
  const principal = D * nRounded;
  const interest = D * (nRounded * (nRounded + 1)) / 2400 * R;
  return {
    tenure: nRounded,
    principal: round2(principal),
    interest: round2(interest),
  };
}

/** Round to 2 decimal places */
function round2(val) {
  return Math.round(val * 100) / 100;
}
