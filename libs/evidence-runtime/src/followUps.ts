import {
  FollowUpsSchema,
  questionKey,
  type FollowUps,
} from '@evidence/protocol/agent';

export const followUpInstructions =
  '仅当本轮有已核实来源的回答或 explain、clarify 仍有值得追问的内容，才可在同一个结尾 JSON 内附 followUps，格式为 [{"topic":"source","question":"…？"}]。提供 0 至 3 个用户可以直接提出的单行纯文本问题，每项最多 64 个字符。topic 只用 source、rule、next、what_if、contract、evidence、clarify。紧扣本次回答，排除已问过或意思相同的问题。假设须明说，禁止编造事实、替用户作答、要求批准、修改或执行命令。无需追问就省略，不要为了追问创建来源。';

// Only the optional extension is recoverable. Unknown keys on the original
// result must still reach the strict receipt / review schema.
export function separateQuestions(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    return { body: value, items: undefined };
  const { followUps, ...body } = value as Record<string, unknown>;
  return { body, items: followUps };
}
export function acceptedQuestions(
  items: unknown,
  requestId: string,
  revision: number,
  asked: readonly string[],
): { followUps?: FollowUps } {
  const parsed = FollowUpsSchema.safeParse({ items, requestId, revision });
  if (!parsed.success) return {};
  const seen = new Set(asked.map(questionKey));
  const unique = parsed.data.items.filter(({ question }) => {
    const key = questionKey(question);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return unique.length
    ? { followUps: { requestId, revision, items: unique } }
    : {};
}
