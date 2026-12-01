import { env } from '../config/env.js';
import { rentalDays } from './dates.js';

const round2 = (n) => Math.round(n * 100) / 100;

/**
 * Rental Total = Rental Price (days x price per day) + service fee + security deposit.
 * Always calculated on the server so the client can never set its own price.
 */
export function quoteRental(product, startDate, endDate) {
  const days = rentalDays(startDate, endDate);
  const rentalPrice = round2(days * product.pricePerDay);
  const serviceFee = round2(rentalPrice * env.serviceFeeRate);
  const securityDeposit = round2(product.securityDeposit || 0);
  const rentalTotal = round2(rentalPrice + serviceFee + securityDeposit);
  return {
    days,
    pricePerDay: product.pricePerDay,
    rentalPrice,
    serviceFee,
    serviceFeeRate: env.serviceFeeRate,
    securityDeposit,
    rentalTotal,
  };
}

export { round2 };
