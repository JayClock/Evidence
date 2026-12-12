import type { DeliveryField, DeliveryRoute } from './routes.js';

/** Keep identity, modeled key facts, business times, amounts and quantities. */
export function isSummaryField(field: DeliveryField): boolean {
  const { name, valueType, required } = field;
  return (
    name === 'id' ||
    (required && valueType === 'id') ||
    (field.keyData === true &&
      !['list', 'map', 'bytes', 'dynamic'].includes(valueType)) ||
    field.timeRole !== undefined ||
    valueType === 'money' ||
    (required &&
      valueType === 'string' &&
      /(?:^|_)(?:code|number|no|sku)$/.test(name)) ||
    (['int', 'uint', 'double', 'decimal'].includes(valueType) &&
      /(?:^|_)(?:amount|total|minor|quantity|qty|count|units|price)$/.test(
        name,
      ))
  );
}

export function summaryOf(
  route: DeliveryRoute,
  value: Record<string, unknown>,
) {
  const keys = new Set(
    route.outputFields.filter(isSummaryField).map(({ name }) => name),
  );
  keys.add('id');
  keys.add('_links');
  if (route.requestRef === route.entityRef) keys.add('requestState');
  return Object.fromEntries(
    Object.entries(value).filter(([name]) => keys.has(name)),
  );
}
