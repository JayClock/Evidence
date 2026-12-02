import { createAcceptanceModel } from '../testing/acceptance.js';
import { loadModelFromDocument } from '../adapter/modelAdapter.js';
import { validateProjection } from '../loader/apiLoader.js';
import { buildDelivery, buildProjection } from '../projector.js';
import { operationFor } from '../testing/contract.js';

const callback = 'role.payment-gateway';
const confirm = 'route.confirm.confirmation.payment';

const model = (delegated: boolean) => {
  const doc = createAcceptanceModel();
  const payment = doc.entities.find(({ id }) => id === 'confirmation.payment');
  if (payment?.category !== 'evidence' || payment.contextRef === undefined)
    throw new Error('Missing payment Context');
  doc.entities.push({
    type: 'entity',
    category: 'role',
    kind: 'third_party',
    id: callback,
    contextRef: payment.contextRef,
    name: 'Payment Notifier',
    label: '到账通知方',
  });
  if (delegated) payment.callbackRoleRefs = [callback];
  return { doc, payment };
};

it('delegates only the confirmation write to the named third-party system', () => {
  const { doc } = model(true);
  const snapshot = buildDelivery(doc);
  expect(snapshot.diagnostics).toEqual([]);
  expect(validateProjection(snapshot)).toEqual([]);
  expect(snapshot.routes.find(({ id }) => id === confirm)).toMatchObject({
    allowedPartyRoleRefs: ['role.buyer'],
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
  const overlay = buildProjection({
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
    buildDelivery(doc).routes.find(({ id }) => id === confirm)
      ?.allowedCallbackRoleRefs,
  ).toBeUndefined();
});

it('keeps an explicit callback grant separate from party read and write access', () => {
  const { doc, payment } = model(true);
  delete payment.responsibleRoleRef;
  const { routes } = buildDelivery(doc);
  expect(routes.find(({ id }) => id === confirm)).toMatchObject({
    allowedPartyRoleRefs: [],
    allowedCallbackRoleRefs: [callback],
    exposure: 'external',
  });
  const read = routes.find(
    ({ id }) => id === 'route.read.confirmation.payment',
  );
  expect(read?.allowedPartyRoleRefs).toEqual(['role.buyer', 'role.seller']);
  expect(read?.allowedCallbackRoleRefs).toBeUndefined();
});

it('rejects delegation to an arbitrary role and does not grant it', () => {
  const { doc, payment } = model(true);
  payment.callbackRoleRefs = ['role.seller'];
  const snapshot = buildDelivery(doc);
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
