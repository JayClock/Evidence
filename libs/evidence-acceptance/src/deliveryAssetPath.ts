import { z } from 'zod';

export const deliveryAssetPathSchema = z
  .string()
  .regex(
    /^(?!.*(?:^|\/)\.{1,2}(?:\/|$))[a-zA-Z0-9_%-][a-zA-Z0-9_.%-]*(?:\/[a-zA-Z0-9_%-][a-zA-Z0-9_.%-]*)*$/,
  );
