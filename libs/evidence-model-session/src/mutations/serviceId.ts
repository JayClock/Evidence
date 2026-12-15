import type { AttributeAST } from '@evidence/schema';

export const SERVICE_ID_ATTRIBUTE: AttributeAST = {
  name: 'id',
  label: '实例编号',
  meaning: '服务端生成的资源实例唯一标识。',
  valueType: 'id',
  required: true,
};

export function withServiceId(
  fields: readonly AttributeAST[] = [],
): AttributeAST[] {
  return fields.some(({ name }) => name === SERVICE_ID_ATTRIBUTE.name)
    ? [...fields]
    : [{ ...SERVICE_ID_ATTRIBUTE }, ...fields];
}
