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

  it('routes targeted model reads before asking for the full document', () => {
    for (const tool of [
      'get_canvas_focus_context',
      'inspect_context_map',
      'search_model_entities',
      'inspect_story',
      'evaluate_rule_or_scenario',
    ])
      expect(EVIDENCE_SYSTEM_PROMPT).toContain(tool);
  });

  it('prioritizes business clarification over data enrichment', () => {
    expect(EVIDENCE_SYSTEM_PROMPT).toContain(CLARIFICATION_PROMPT);
    expect(STORMING_PROMPT).toContain('不写资料出处或摘录');
    for (const businessOperator of [
      'link_channel_response',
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
      /模糊或残缺[\s\S]*从零建模[\s\S]*先在回复中起草领域故事[\s\S]*「原文事实」与「待确认补全」[\s\S]*确认前禁止调用任何模型写入算子/,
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
    expect(STORMING_PROMPT).toContain('领域数据资源用 fixtures 建立');
    expect(STORMING_PROMPT).toContain('用 prerequisites 引用');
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

  it('asks the modeling agent to record business narration and keep stories anchored', () => {
    expect(EVIDENCE_SYSTEM_PROMPT).toContain('`narration`');
    expect(EVIDENCE_SYSTEM_PROMPT).toContain(
      '只依据本步事实、上述直接关联和 `basedOn` 直接引用的前置单据',
    );
    expect(EVIDENCE_SYSTEM_PROMPT).toContain('`workObjectRef` 只填具体凭证');
    expect(EVIDENCE_SYSTEM_PROMPT).toContain(
      '不为 `plays_role` 映射、角色凭证或单纯提供佐证的凭证增设步骤',
    );
    expect(EVIDENCE_SYSTEM_PROMPT).toContain(
      '支撑凭证（`other_evidence`）及其外部上下文角色（`role.context`）',
    );
    expect(EVIDENCE_SYSTEM_PROMPT).toContain(
      '角色凭证（`role.evidence`）及其扮演渠道或实际提供的凭证',
    );
    expect(EVIDENCE_SYSTEM_PROMPT).toContain(
      '签发支撑单据或回调确认的第三方服务（`role.third_party`）',
    );
    expect(EVIDENCE_SYSTEM_PROMPT).toContain('不要在旁白中提及 `role.domain`');
    expect(EVIDENCE_SYSTEM_PROMPT).toContain('作为哪份凭据、对应哪笔请求');
    expect(STORMING_PROMPT).toContain(
      '保存旁白前，先核对本步凭证直接关联的支撑凭证',
    );
    expect(EVIDENCE_SYSTEM_PROMPT).toContain('简短动词');
    expect(STORMING_PROMPT).toContain('primaryContextRef');
    expect(STORMING_PROMPT).toContain('超过 14 步必须拆分');
    expect(WORKFLOW_PROMPT).toContain('同一份修改');
  });

  it('routes business remedies to breach branches and technical rejections to acceptance', () => {
    expect(WHAT_IF_PROMPT).toContain(
      '从 forkedFrom 的触发点续写 breach_branch',
    );
    expect(WHAT_IF_PROMPT).toContain('由验收层自动推导');
    expect(WHAT_IF_PROMPT).toContain(
      '用 update_rule 将 counterexamples 写到具体规则',
    );
  });
});
