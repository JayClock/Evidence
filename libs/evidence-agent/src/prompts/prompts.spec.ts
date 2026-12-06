import { describe, expect, it } from 'vitest';
import {
  CLARIFICATION_PROMPT,
  composeEvidenceSystemPrompt,
  EVIDENCE_SYSTEM_PROMPT,
  MODELING_PROMPT,
  ROLE_PROMPT,
  STORMING_PROMPT,
  WHAT_IF_PROMPT,
  WORKFLOW_PROMPT,
} from './index.js';

describe('evidence modeling instructions', () => {
  it('preserves the full prompt and omits only the requested sections', () => {
    const leading = [
      ROLE_PROMPT,
      MODELING_PROMPT,
      STORMING_PROMPT,
      CLARIFICATION_PROMPT,
    ];
    expect(EVIDENCE_SYSTEM_PROMPT).toBe(
      [...leading, WHAT_IF_PROMPT, WORKFLOW_PROMPT].join('\n\n'),
    );
    expect(composeEvidenceSystemPrompt({ omit: ['whatIf'] })).toBe(
      [...leading, WORKFLOW_PROMPT].join('\n\n'),
    );
    expect(composeEvidenceSystemPrompt({ omit: ['workflow', 'whatIf'] })).toBe(
      leading.join('\n\n'),
    );
  });

  it('prioritizes business clarification over data enrichment', () => {
    expect(EVIDENCE_SYSTEM_PROMPT).toContain(CLARIFICATION_PROMPT);
    expect(STORMING_PROMPT).toContain('不写资料出处或摘录');
    for (const businessOperator of [
      'link_proposal_to_rfp',
      'split_evidence_to_pair',
      'bind_party_role',
      'identify_subject_matter',
      'roleify_and_invert_dependency',
    ]) {
      expect(CLARIFICATION_PROMPT.indexOf(businessOperator)).toBeGreaterThan(
        -1,
      );
      expect(CLARIFICATION_PROMPT.indexOf(businessOperator)).toBeLessThan(
        CLARIFICATION_PROMPT.indexOf('bind_key_data_source'),
      );
    }
  });

  it('requires a reviewed story before writing ambiguous or new scenarios and executes precise edits directly', () => {
    expect(WORKFLOW_PROMPT).toMatch(
      /模糊或残缺[\s\S]*从零建模[\s\S]*先在回复中起草领域故事[\s\S]*「原文事实」与「待确认补全」[\s\S]*确认前禁止调用写入算子或 apply_model_patch/,
    );
    expect(WORKFLOW_PROMPT).toMatch(
      /明确的修改指令[^\n]+update_attribute[^\n]+update_rule[^\n]+run_sensors/,
    );
    expect(WORKFLOW_PROMPT).toMatch(
      /异常或局部后续流程[^\n]+forkSource[^\n]+确认[^\n]+暂存分支/,
    );
  });

  it('declares domain seeds in fixtures for both forms of anchored entrance', () => {
    expect(STORMING_PROMPT).toContain('steps 的工作对象必须是凭证');
    expect(STORMING_PROMPT).toContain(
      '签约前入口凭证（询价或独立报价）仍是第一步',
    );
    expect(STORMING_PROMPT).toMatch(
      /外部领域资源通过 fixtures 声明数据种子[^。]*pathParameters 引用种子 values 中的 ID/,
    );
  });

  it('distinguishes a hypothesis, an authorized outcome and delivery', () => {
    expect(CLARIFICATION_PROMPT).toContain('点击打开只读');
    expect(WHAT_IF_PROMPT).toContain('假设不是业务事实');
    expect(WHAT_IF_PROMPT).toContain(
      '条件或处置不明确时，回译方案并请业务方澄清',
    );
    expect(WHAT_IF_PROMPT).toContain('这项补偿不履行会怎样');
    expect(WHAT_IF_PROMPT).toContain('不猜测诉讼');
    expect(WORKFLOW_PROMPT).toContain('业务缺口不是保存的阻塞条件');
    expect(WORKFLOW_PROMPT).toContain('真实 HTTP 验收');
  });

  it('asks the modeling agent to record business narration and describe rejections as attempts', () => {
    expect(EVIDENCE_SYSTEM_PROMPT).toContain('`narration`');
    expect(EVIDENCE_SYSTEM_PROMPT).toContain(
      '仅基于本步事实与 `basedOn` 直接引用的前置单据',
    );
    expect(EVIDENCE_SYSTEM_PROMPT).toContain('`workObjectRef` 只填具体凭证');
    expect(EVIDENCE_SYSTEM_PROMPT).toContain(
      '不为映射或 `role.evidence` 单列步骤',
    );
    expect(EVIDENCE_SYSTEM_PROMPT).toContain('作为哪份凭据、对应哪笔请求');
    expect(EVIDENCE_SYSTEM_PROMPT).toContain('简短动词');
    expect(EVIDENCE_SYSTEM_PROMPT).toContain('`expectedStatus >= 400`');
    expect(EVIDENCE_SYSTEM_PROMPT).toContain('不得写成活动已完成');
    expect(WORKFLOW_PROMPT).toContain('同一份修改');
  });

  it('routes confirmed rejections and breach remedies to separate story operators', () => {
    expect(WHAT_IF_PROMPT).toContain('补偿或追责用 record_breach_outcome');
    expect(WHAT_IF_PROMPT).toMatch(
      /直接拒收用 fork_story（kind: "negative"），将 forkSource 填入 forkedFrom[^\n]+forkSource\.asOf[^\n]+expectedStatus[^\n]+inputs[^\n]+expect\["\$\.code"\][^\n]+verdict\.attempts[^\n]+narration/,
    );
    expect(WHAT_IF_PROMPT).toContain('拒收与补偿并存时分别记录');
  });
});
