import type { LiveDeliveryPreview } from '@evidence-poc/desktop-contracts/delivery';

export function deliveryNegativeStats({
  preview,
}: Pick<LiveDeliveryPreview, 'preview'>) {
  const cases = Object.values(preview.negativeDefenses).flatMap(
    (items) => items ?? [],
  );
  return {
    ruleCounterexamples: cases.filter(
      ({ origin }) => origin === 'rule_counterexample',
    ).length,
    derived: cases.filter(({ origin }) => origin === 'derived').length,
  };
}
