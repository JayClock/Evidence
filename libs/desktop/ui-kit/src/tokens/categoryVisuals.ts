export const CATEGORY_TOKENS = {
  context: {
    stroke: '#5b6472',
    fill: '#f8fafc',
    simplifiedFill: '#f8fafc',
    text: '#334155',
    radius: 8,
    label: '业务边界',
  },
  evidence: {
    stroke: '#e84c6f',
    fill: '#fff1f5',
    simplifiedFill: '#ffe4ec',
    text: '#9f1239',
    radius: 2,
    label: '业务凭证',
  },
  participant: {
    stroke: '#4f8a65',
    fill: '#eff8f1',
    simplifiedFill: '#e3f5e8',
    text: '#166534',
    radius: 12,
    label: '参与者 / 标的',
  },
  role: {
    stroke: '#c27b0e',
    fill: '#fff8e8',
    simplifiedFill: '#fef0c7',
    text: '#92400e',
    radius: 12,
    label: '业务角色',
  },
} as const;

export const ROLE_BADGE_STYLE = {
  fill: '#fef3c7',
  border: '#d97706',
  text: '#78350f',
} as const;

export const FULFILLMENT_GROUP_STYLE = {
  border: '#e5a4b4',
  fill: 'rgb(255 241 245 / 30%)',
} as const;

export const EDGE_STYLES = {
  stroke: '#475569',
  role_refs: '#94a3b8',
  outgoing: '#2563eb',
  incoming: '#7c3aed',
  plays_role: '#d97706',
  dashed: '5 4',
  width: 1.65,
  activeWidth: 2.6,
} as const;
