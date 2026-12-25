export function passesAssumptionGate(
  strict: boolean,
  pending: readonly unknown[],
): boolean {
  return !strict || pending.length === 0;
}
