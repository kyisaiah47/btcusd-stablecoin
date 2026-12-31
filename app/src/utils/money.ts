/**
 * Amount parsing, display formatting and loan previews.
 * wBTC and prices use 8 decimals, BTCUSD uses 18.
 */

import { PROTOCOL } from '../constants';

const USD_UNIT = 10n ** 18n;

/** Exact decimal parsing, so large dollar amounts never pick up float dust. */
export function parseUnits(value: string, decimals: number): bigint {
  const [whole = '', fraction = ''] = value.split('.');
  const digits = (whole || '0') + fraction.slice(0, decimals).padEnd(decimals, '0');
  return /^\d+$/.test(digits) ? BigInt(digits) : 0n;
}

/** 18-decimal dollars to text, always rounded down. */
export function usd(amount: bigint): string {
  const whole = amount / USD_UNIT;
  const cents = (amount % USD_UNIT) / 10n ** 16n;
  const showCents = whole < 100n && cents > 0n;
  return `$${whole.toLocaleString('en-US')}${showCents ? '.' + cents.toString().padStart(2, '0') : ''}`;
}

/** 8-decimal Bitcoin to text without trailing zeros. */
export function btc(amount: bigint): string {
  const fraction = (amount % 100000000n).toString().padStart(8, '0').replace(/0+$/, '');
  return `${amount / 100000000n}${fraction ? '.' + fraction : ''}`;
}

/** Dollar value (18 decimals) of an amount of Bitcoin. */
export function valueOf(collateral: bigint, btcPrice: bigint): bigint {
  return collateral * btcPrice * 100n;
}

/**
 * Most that can still be borrowed. Uses the 150% minimum the vault enforces on
 * mint; MAX_LTV (66.67%) rounds to 149.99% and would be rejected at the limit.
 */
export function borrowable(collateral: bigint, debt: bigint, btcPrice: bigint): bigint {
  const max = (valueOf(collateral, btcPrice) * PROTOCOL.PRECISION) / PROTOCOL.MIN_COLLATERAL_RATIO;
  return max > debt ? max - debt : 0n;
}

/** Bitcoin price (18-decimal dollars) at which the loan can be liquidated. */
export function riskPrice(collateral: bigint, debt: bigint): bigint {
  if (collateral <= 0n || debt <= 0n) return 0n;
  return (debt * PROTOCOL.LIQUIDATION_THRESHOLD * 100000000n) / (PROTOCOL.PRECISION * collateral);
}

/** Debt as a share of the locked Bitcoin's value, from 0 to 1. */
export function debtShare(collateral: bigint, debt: bigint, btcPrice: bigint): number {
  const value = valueOf(collateral, btcPrice);
  if (debt <= 0n) return 0;
  if (value <= 0n) return 1;
  return Math.min(1, Number((debt * 10000n) / value) / 10000);
}

/** Applies one keypad press to an amount. */
export function pressKey(current: string, key: string, decimals: number): string {
  if (key === 'back') return current.slice(0, -1);
  if (key === '.') return current.includes('.') ? current : (current || '0') + '.';
  if (current === '0') return key;
  const [whole, fraction] = current.split('.');
  if (fraction !== undefined ? fraction.length >= decimals : whole.length >= 9) return current;
  return current + key;
}
