export function answerQuestion(prompt, requests) {
  const hypothetical = prompt.endsWith('如果买 5 件，总价是多少？');
  requests.push({
    hypothetical,
    readOnly: prompt.includes('只读探问'),
    prior: prompt.includes('"previous"'),
  });
  const result = {
    sequence: 1,
    storyId: 'direct-order',
    stepId: 'sign',
    fieldName: 'total_amount_minor',
    ...(!hypothetical && {
      followUps: [
        { topic: 'source', question: '单价来自哪张凭证？' },
        { topic: 'what_if', question: '如果买 5 件，总价是多少？' },
      ],
    }),
  };
  return {
    text: [
      hypothetical
        ? '假设单价不变，5 件 × ¥15.00 = ¥75.00。'
        : '3 件 × ¥15.00 = ¥45.00。\n\n' +
          Array.from(
            { length: 24 },
            (_, i) => i + 1 + '. 核对数量、单价与金额单位。',
          ).join('\n'),
      '\n\n```evidence-',
      'story\n' + JSON.stringify(result) + '\n```',
    ],
  };
}
