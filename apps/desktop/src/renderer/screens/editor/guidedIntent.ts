export const draftRequest = '请按已确认的约定起草：';

const inquiry =
  /[?？]|(?:^|[。！!，,；;\n])\s*(?:请|麻烦)?(?:帮我|你)?(?:如果|假如|假设|要是|倘若|试算|推演|查询|查看|核对|查一下|看看|解释|分析|对比|请问|列出|展示|告诉我|能否|可否|能不能|是否|what\b|how\b|why\b|if\b|suppose\b|explain\b)|什么|怎么|为什么|为何|如何处理|会怎样|哪[一张份个种]|多少钱|几天|谁[来定付给收]|[吗呢]$/iu;
const uncertain =
  /不确定|不清楚|不太清楚|还没定|不知道|也许|可能是|暂不|暂时不|先不|不要|别改|不修改|不写入|只读|只讨论|先讨论|再想想|待核实|待确认|暂缓|拒绝|保留原约定|^确认并更新|^(?:对|好|好的|行|可以|是的|没问题|确认|同意|就这样|继续|跳过|算了|不对|未知|剩下的你帮我起草吧|(?:对[，, ]*)?就按这个约定)$/u;
const protectedEdit =
  /删除|移除|清空|覆盖|重建|重写|换掉|推翻|替换|撤销|废弃|作废原|(?:修改|调整|更改|改成|改为|改掉|改动).{0,32}(?:批量|全部|所有|统一|已确认|已核实|已审核)|(?:批量|全部|所有|统一|已确认|已核实|已审核).{0,32}(?:修改|调整|更改|改成|改为|改掉|改动)|\b(?:delete|remove|overwrite|replace|clear|reset)\b/iu;

// Only the explicit button on a live proposal can authorize a protected change.
// Routing chooses the conversation pace. The runtime checks actual operations.
export function guidedIntent(prompt: string) {
  const text = prompt
    .trim()
    .replace(/[。！!]+$/u, '')
    .trimEnd();
  if (
    !text ||
    uncertain.test(text) ||
    /^(?:再|继续|重新|帮我|请再)(?:核对|看看|分析|检查|解释|对比|查看|查询)/u.test(
      text,
    ) ||
    /^(?:好像|也许|嗯|不太确定|随便|继续聊|再说吧|待定|再看看|稍后再说)|[吗呢]$/u.test(
      text,
    )
  )
    return 'discuss';
  const condition =
    /^如果[^，,。！？?]+[，,]\s*[^。！？?]*(?:则|就|应当|必须|自动)[^。！？?]+$/u.test(
      text,
    );
  if (inquiry.test(text) && !condition) return 'discuss';
  if (protectedEdit.test(text)) return 'review';
  const request = /^(?:请|麻烦)?(?:你|AI)?(?:帮我|继续)?起草\s*(.*)$/iu.exec(
    text,
  );
  if (text.startsWith(draftRequest) || request) {
    const scope = (request?.[1] ?? text.slice(draftRequest.length)).trim();
    return /[\p{L}\p{N}]{2}/u.test(scope) &&
      !/^(?:剩下的|其余的|这个|那个|一下|就行了)吧?$/u.test(scope)
      ? 'handover'
      : 'discuss';
  }
  return 'write';
}
