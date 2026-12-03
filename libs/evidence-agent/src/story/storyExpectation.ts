import type { NextStepExpectation } from './types.js';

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
