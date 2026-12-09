import {
  CONTEXT_KINDS,
  EVIDENCE_KINDS,
  PARTICIPANT_KINDS,
  ROLE_KINDS,
  type RoleEntityAST,
} from '@evidence/schema';
import {
  getNodeDescriptor,
  isContextNodeType,
  NODE_DESCRIPTOR_MANIFEST,
  resolveEntityNodeType,
  type CanvasNodeType,
} from './nodeDescriptors.js';

const contexts = CONTEXT_KINDS.map((kind) => `context.${kind}` as const);
const evidence = EVIDENCE_KINDS.map((kind) => `evidence.${kind}` as const);
const participants = PARTICIPANT_KINDS.map(
  (kind) => `participant.${kind}` as const,
);
const roles = ROLE_KINDS.map((kind) => `role.${kind}` as const);
const virtual = 'virtual.collapsed_context';
const allTypes: CanvasNodeType[] = [
  ...contexts,
  ...evidence,
  ...participants,
  ...roles,
  virtual,
];
const pills = new Set<CanvasNodeType>([
  ...participants,
  ...roles.filter((type) => type !== 'role.evidence'),
]);

describe('canvas node descriptors', () => {
  it('covers every schema kind and the generated placeholder', () => {
    expect(Object.keys(NODE_DESCRIPTOR_MANIFEST).sort()).toEqual(
      allTypes.toSorted(),
    );
  });

  it.each(allTypes)('%s has the correct size in each density', (type) => {
    const descriptor = getNodeDescriptor(type);
    const container = type.startsWith('context.');
    expect(descriptor.type).toBe(type);
    expect(isContextNodeType(type)).toBe(container);
    expect(descriptor.isVirtual).toBe(type === virtual);
    expect(descriptor.measureSize('simplified')).toEqual(
      container
        ? { width: 260, height: 84 }
        : pills.has(type)
          ? { width: 180, height: 54 }
          : { width: 220, height: 82 },
    );
    expect(descriptor.measureSize('standard')).toEqual(
      container ? { width: 260, height: 84 } : { width: 220, height: 156 },
    );
  });

  it('never infers virtual status from the entity id', () => {
    const role: RoleEntityAST = {
      type: 'entity',
      category: 'role',
      kind: 'context',
      id: '__collapsed_ctx:looks-like-a-placeholder',
      contextRef: 'host',
      key: 'role',
      name: 'Role',
      label: '角色',
    };
    expect(resolveEntityNodeType(role)).toBe('role.context');
    expect(
      resolveEntityNodeType(
        { ...role, id: 'opaque-id' },
        { virtualCollapsed: true },
      ),
    ).toBe(virtual);
  });
});
