import type { NextStepExpectation } from './types.js';

export const describeConfirmationRole = (
  label: string,
  observedProviders: readonly string[],
) => {
  const documents = [...new Set(observedProviders)].map(
    (name) => `《${name}》`,
  );
  return documents.length ? `${label}（由${documents.join('、')}提供）` : label;
};

export const describeStoryExpectation = ({
  assignedToRoleLabel,
  expectedWorkObject,
  deadlineNotice,
  isControlGap,
}: NextStepExpectation): string => {
  const action = `${isControlGap ? '落实' : '接续'}${expectedWorkObject}`;
  return assignedToRoleLabel === '责任方待明确'
    ? `待${deadlineNotice ?? ''}${action}，责任方待明确。`
    : `待${assignedToRoleLabel}${deadlineNotice ?? ''}${action}。`;
};
