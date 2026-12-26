import {
  guidedConfirmationText,
  type GuidedProposal,
} from '@evidence/desktop-feature-agent';

export const draftRequest = '请按已确认的约定起草：';

const agreement =
  /^(?:对[，, ]*|好的?[，, ]*)?(?:就按这个约定|按这个约定更新|按这个方案更新|确认并更新|确认更新|就这么定)$/u;
const questionOrRefusal =
  /[?？\n]|如果|假如|假设|要是|是否|能否|可否|怎么|为何|为什么|什么|怎样|能不能|不要|别改|不改|不写|先不|只读|讨论|推演|吗$|呢$/u;
const broadChange =
  /删除|移除|替换|重做|重建|清空|换掉|覆盖|全部|所有|批量|一律|统一/u;
const specificUpdate =
  /^(?:请)?(?:帮我)?(?:把|将)([^，,。；;！？!?、]{2,60})(?:改成|改为|设为|调整为)\s*\d+(?:\.\d+)?\s*(?:分钟|小时|天|日|周|个月|元|%|％)$/u;

// Free-form answers remain read-only. A write needs either agreement to the
// current proposal or a single explicit change with a named value and unit.
export function guidedIntent(prompt: string, proposal?: GuidedProposal) {
  const text = prompt
    .trim()
    .replace(/[。！!]+$/u, '')
    .trimEnd();
  if (proposal && agreement.test(text))
    return {
      phase: 'write',
      confirmation: guidedConfirmationText(proposal),
    } as const;

  if (!questionOrRefusal.test(text) && !broadChange.test(text)) {
    const scope = text.startsWith(draftRequest)
      ? text.slice(draftRequest.length).trim()
      : /^(?:请|麻烦)?(?:你|AI)?(?:帮我|继续)?起草\s*(.+)$/iu.exec(text)?.[1];
    if (
      scope &&
      /[\p{L}\p{N}]{2}/u.test(scope) &&
      !/^(?:剩下的|其余的|这个|那个|一下|就行了)吧?$/u.test(scope) &&
      !/有何|影响|[；;。]/u.test(scope)
    )
      return { phase: 'handover' } as const;

    const target = specificUpdate.exec(text)?.[1];
    if (target && !/并且|同时|以及|和|与|这个|那个|它们/u.test(target))
      return { phase: 'write' } as const;
  }
  return { phase: 'discuss' } as const;
}
