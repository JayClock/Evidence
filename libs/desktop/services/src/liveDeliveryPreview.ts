import { previewDelivery, parseLiveDeliveryInput } from '@evidence/runtime';
export { parseLiveDeliveryInput };
import type {
  LiveDeliveryInput,
  LiveDeliveryPreview,
} from '@evidence/desktop-contracts/delivery';
export const livePreviewOf = (
  request: LiveDeliveryInput,
): Promise<LiveDeliveryPreview> =>
  previewDelivery(parseLiveDeliveryInput(request));
