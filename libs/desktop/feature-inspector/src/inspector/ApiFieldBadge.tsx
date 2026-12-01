import { Badge } from '@evidence-poc/desktop-ui-kit';
import type { DeliveryField } from '@evidence-poc/evidence-api/delivery';

export function ApiFieldBadge({ field }: { field: DeliveryField }) {
  const label =
    field.reason !== 'caller' ? '只读' : field.required ? '必填' : '可选';
  return (
    <Badge variant="secondary" aria-label={`${field.label}：${label}`}>
      {label}
    </Badge>
  );
}
