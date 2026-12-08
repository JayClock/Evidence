import {
  buildProjection,
  hasErrors,
  loadModel,
  type DeliveryBundle,
} from '@evidence/api';

import {
  configForModelDirectory,
  selectionForModelDirectory,
} from '@evidence/model-io';

/** Reads a model root and projects its delivery. */
export const readDelivery = async (
  modelRoot: string,
): Promise<DeliveryBundle> => {
  const loaded = await loadModel(modelRoot);
  if (loaded.index === null) {
    throw new Error(loaded.diagnostics.map((item) => item.message).join('；'));
  }
  const { delivery } = configForModelDirectory(modelRoot);
  const built = buildProjection({
    hypermediaFormat: delivery.hypermediaFormat,
    policy: delivery,
    index: loaded.index,
    selection: selectionForModelDirectory(modelRoot),
  });
  if (hasErrors(built.diagnostics)) {
    throw new Error(built.diagnostics.map((item) => item.message).join('；'));
  }
  return built.projection;
};
