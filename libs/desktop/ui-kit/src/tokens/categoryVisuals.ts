export const CATEGORY_TOKENS = {
  context: {
    stroke: '#64748b',
    businessFill: '#f8fafc',
    tint: '#f1f5f9',
    text: '#334155',
    borderMuted: 'rgb(100 116 139 / 0.35)',
    radius: 8,
    label: '业务边界',
  },
  evidence: {
    stroke: '#e11d48',
    businessFill: '#fff5f7',
    tint: '#ffe4e9',
    text: '#9f1239',
    borderMuted: 'rgb(225 29 72 / 0.36)',
    radius: 2,
    label: '凭证',
  },
  participant: {
    stroke: '#2f855a',
    businessFill: '#f2fbf5',
    tint: '#e2f5e9',
    text: '#145f30',
    borderMuted: 'rgb(47 133 90 / 0.36)',
    radius: 12,
    label: '参与元素',
  },
  role: {
    stroke: '#b45309',
    businessFill: '#fffbeb',
    tint: '#fef3c7',
    text: '#8e3e0e',
    borderMuted: 'rgb(180 83 9 / 0.38)',
    radius: 12,
    label: '角色',
  },
} as const;

export const ROLE_BADGE_STYLE = {
  fill: '#fef7e0',
  border: 'rgb(180 83 9 / 0.42)',
  text: '#78350f',
} as const;

export const EDGE_STYLES = {
  stroke: '#475569',
  engineeringStroke: '#94a3b8',
  role_refs: '#94a3b8',
  outgoing: '#2563eb',
  incoming: '#7c3aed',
  plays_role: '#d97706',
  signs: '#0f766e',
  dashed: '5 4',
  width: 1.65,
  activeWidth: 2.6,
} as const;
