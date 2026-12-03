import { expect, it } from 'vitest';
import { createProcurementBaseModel } from '../testing/procurement.js';
import { buildDeliveryRoutes } from './routes.js';
import {
  buildDeliveryContract,
  buildModelDelivery,
  serviceContractsOf,
} from './modelDelivery.js';
import { weaveHypermedia } from '../http/hateoasWeaver.js';
import { renderHypermedia } from '../http/hypermedia.js';

it('keeps public names and HAL stable with different entity IDs and multiple signing entrances', () => {
  const fixture = (variant: string) => {
    const base = createProcurementBaseModel();
    const ids = new Map(
      base.entities.map(({ id }, index) => [
        id,
        `${variant}${index.toString(16).padStart(7, '0')}-0000-5000-8000-000000000000`,
      ]),
    );
    const ref = (id: string) => ids.get(id)!;
    const document = {
      ...base,
      manifest: {
        ...base.manifest,
        entryContextRefs: base.manifest.entryContextRefs.map(ref),
      },
      entities: base.entities.map((entity) => ({
        ...entity,
        id: ref(entity.id),
        ...('contextRef' in entity &&
          entity.contextRef && { contextRef: ref(entity.contextRef) }),
        ...(entity.category === 'context' &&
          entity.rootRefs && { rootRefs: entity.rootRefs.map(ref) }),
        ...(entity.category === 'context' &&
          entity.parentContextRef && {
            parentContextRef: ref(entity.parentContextRef),
          }),
        ...(entity.category === 'evidence' &&
          entity.roleRefs && { roleRefs: entity.roleRefs.map(ref) }),
        ...(entity.category === 'evidence' &&
          entity.responsibleRoleRef && {
            responsibleRoleRef: ref(entity.responsibleRoleRef),
          }),
      })),
      relationships: base.relationships.map((edge) => ({
        ...edge,
        sourceRef: ref(edge.sourceRef),
        targetRef: ref(edge.targetRef),
      })),
    };
    const proposal = document.entities.find(
      ({ key }) => key === 'proposal.quotation',
    )!;
    const alternate = {
      ...proposal,
      id: `${variant}fffffff-0000-5000-8000-000000000000`,
      key: 'alternate.quotation',
    };
    document.entities.push(alternate);
    const answers = document.relationships.find(
      ({ sourceRef }) => sourceRef === proposal.id,
    )!;
    const signs = document.relationships.find(
      ({ targetRef }) => targetRef === proposal.id,
    )!;
    document.relationships.push(
      { ...answers, id: 'relation.alternate-answers', sourceRef: alternate.id },
      { ...signs, id: 'relation.alternate-signs', targetRef: alternate.id },
    );
    return document;
  };
  const project = (variant: string) => {
    const document = fixture(variant);
    const routes = buildDeliveryRoutes(document);
    const projection = buildModelDelivery(document, undefined, routes);
    const openapi = buildDeliveryContract(
      document,
      routes,
      undefined,
      'hal-forms',
    );
    const hypermedia = weaveHypermedia(document, routes);
    return {
      identities: routes.map(({ id, entityRef }) => ({ id, entityRef })),
      publicRoutes: routes.map(
        ({ id, operationId, method, path, serviceId }) => ({
          operationId,
          method,
          path,
          serviceId,
          hal: renderHypermedia(hypermedia, id, { format: 'hal-forms' }),
        }),
      ),
      components: Object.keys(openapi.components.schemas).sort(),
      services: serviceContractsOf(projection).map(
        ({ serviceId }) => serviceId,
      ),
    };
  };
  const { identities: before, ...left } = project('0');
  const { identities: after, ...right } = project('f');
  expect(before).not.toEqual(after);
  expect(left).toEqual(right);
  const signings = left.publicRoutes.filter(({ operationId }) =>
    operationId.startsWith('sign-from-'),
  );
  expect(signings.map(({ operationId }) => operationId)).toEqual([
    'sign-from-alternate.quotationContractAgreement',
    'sign-from-proposal.quotationContractAgreement',
  ]);
  expect(new Set(signings.map(({ path }) => path)).size).toBe(2);
  expect(left.components).toContain('contract_agreement');
});
