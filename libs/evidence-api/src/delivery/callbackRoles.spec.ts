import { createAcceptanceModel } from '../testing/acceptance.js';
import { loadModelFromDocument } from '../adapter/modelAdapter.js';
import { validateProjection } from '../loader/apiLoader.js';
import {
  buildSelectedDelivery,
  buildSelectedProjection,
} from '../testing/selectedRoutes.js';
import { operationFor } from '../testing/contract.js';

const callback = '01000005-0000-5000-8000-000000000000';
const confirm = 'route.confirm.462c8452-5d3d-53b2-a9a6-e4450c3c83f1';

const model = (delegated: boolean) => {
  const doc = createAcceptanceModel();
  const payment = doc.entities.find(
    ({ id }) => id === '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
  );
  if (payment?.category !== 'evidence' || payment.contextRef === undefined)
    throw new Error('Missing payment Context');
  doc.entities.push({
    type: 'entity',
    category: 'role',
    kind: 'third_party',
    id: callback,
    key: 'role.callback',
    contextRef: payment.contextRef,
    name: 'Payment Notifier',
    label: '到账通知方',
  });
  if (delegated) payment.callbackRoleRefs = [callback];
  return { doc, payment };
};

it('delegates only the confirmation write to the named third-party system', () => {
  const { doc } = model(true);
  const snapshot = buildSelectedDelivery(doc);
  expect(snapshot.diagnostics).toEqual([]);
  expect(validateProjection(snapshot)).toEqual([]);
  expect(snapshot.routes.find(({ id }) => id === confirm)).toMatchObject({
    allowedPartyRoleRefs: ['60db6e9d-fb72-5844-a565-ecfdfeabe61b'],
    allowedCallbackRoleRefs: [callback],
    exposure: 'external',
  });
  expect(
    snapshot.routes
      .filter((route) => route.id !== confirm)
      .every((route) => route.allowedCallbackRoleRefs === undefined),
  ).toBe(true);
  expect(operationFor(snapshot, confirm)).toMatchObject({
    'x-evidence-allowed-callback-roles': [callback],
  });
  expect(snapshot.journeys).toContainEqual(
    expect.objectContaining({ routeId: confirm, roleRef: callback }),
  );
  const overlay = buildSelectedProjection({
    index: loadModelFromDocument(doc).index!,
    design: {
      journeys: [{ id: 'notify', routeId: confirm, roleRef: callback }],
    },
  });
  expect(overlay.diagnostics).toEqual([]);
  expect(overlay.projection.journeys[0]).toMatchObject({ roleRef: callback });
});

it('requires explicit delegation on the confirmation', () => {
  const { doc } = model(false);
  expect(
    buildSelectedDelivery(doc).routes.find(({ id }) => id === confirm)
      ?.allowedCallbackRoleRefs,
  ).toBeUndefined();
});

it('keeps an explicit callback grant separate from party read and write access', () => {
  const { doc, payment } = model(true);
  delete payment.responsibleRoleRef;
  const { routes } = buildSelectedDelivery(doc);
  expect(routes.find(({ id }) => id === confirm)).toMatchObject({
    allowedPartyRoleRefs: [],
    allowedCallbackRoleRefs: [callback],
    exposure: 'external',
  });
  const read = routes.find(
    ({ id }) => id === 'route.read.462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
  );
  expect(read?.allowedPartyRoleRefs).toEqual([
    '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
    '49cf3b57-b5d5-5982-a5a6-dda759fc3da4',
  ]);
  expect(read?.allowedCallbackRoleRefs).toBeUndefined();
});

it('rejects delegation to an arbitrary role and does not grant it', () => {
  const { doc, payment } = model(true);
  payment.callbackRoleRefs = ['49cf3b57-b5d5-5982-a5a6-dda759fc3da4'];
  const snapshot = buildSelectedDelivery(doc);
  expect(snapshot.diagnostics).toContainEqual(
    expect.objectContaining({
      code: 'FM_INVALID',
      message: expect.stringContaining('Callback roles'),
    }),
  );
  expect(
    snapshot.routes.find(({ id }) => id === confirm)?.allowedCallbackRoleRefs,
  ).toBeUndefined();
});
