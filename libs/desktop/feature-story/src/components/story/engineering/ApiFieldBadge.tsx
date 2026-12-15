import { Badge } from '@evidence/desktop-ui-kit';
import type { DeliveryField } from '@evidence/fulfillment';

export function ApiFieldBadge({
  field,
  readOnly,
}: {
  field: DeliveryField;
  readOnly?: boolean;
}) {
  const label =
    readOnly || field.reason !== 'caller'
      ? '只读'
      : field.required
        ? '必填'
        : '可选';
  return (
    <Badge variant="secondary" aria-label={`${field.label}：${label}`}>
      {label}
    </Badge>
  );
}
