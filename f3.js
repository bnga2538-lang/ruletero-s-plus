import {runC2} from './cee.js';

export const INITIAL_CASH = 200;

export function assessExposure(cash, peak, exposure) {
  const floor = Math.ceil(3 * peak / 4);
  const cap = Math.floor(cash / 5);
  const reasons = [];
  if (exposure > 0 && exposure > cap) reasons.push('tope del 20 %');
  if (exposure > 0 && cash - exposure < floor) reasons.push('piso del 75 % del máximo');
  return {exposure, floor, cap, reasons, blocked: reasons.length > 0};
}

export function applyF3(shadow) {
  let cash = INITIAL_CASH;
  let peak = cash;
  let drawdown = 0;
  let blocks = 0;
  let bets = 0;
  let hits = 0;
  const rows = shadow.rows.map(row => {
    const before = cash;
    const guard = assessExposure(cash, peak, row.exposure);
    const authorized = row.exposure > 0 && !guard.blocked;
    const delta = authorized ? row.delta : 0;
    cash += delta;
    peak = Math.max(peak, cash);
    drawdown = Math.max(drawdown, peak - cash);
    blocks += Number(guard.blocked);
    bets += Number(authorized);
    hits += Number(authorized && row.hit);
    return {...row, effective: {before, cash, peak, delta, authorized, ...guard}};
  });

  const proposed = shadow.next.reduce((total, bet) => total + bet.unit, 0);
  const decision = assessExposure(cash, peak, proposed);
  return {
    rows,
    next: decision.blocked ? [] : shadow.next,
    shadowNext: shadow.next,
    decision,
    ledger: {cash, peak, drawdown, blocks, bets, hits, shadowCash: INITIAL_CASH + shadow.ledger.net}
  };
}

export function runProtected(history, mode, threshold) {
  return applyF3(runC2(history, mode, threshold));
}
