import { pathToFileURL } from 'node:url';
import {
  addHours,
  conflict,
  fixture,
  hal,
  link,
  listen,
  missing,
  requireWindow,
} from '../../../tools/examples/http-fixture.mjs';
import { workspace, waybillRoot } from './waybill-service.mjs';

export const settlementContext = '9f3d2feb-1bfc-565e-b476-fe3ab2c1ab0f';

export function createSettlementService(waybill) {
  const records = new Map();
  const singletons = new Map();
  function put(href, fields, links) {
    const data = hal(href, fields, links);
    records.set(href, data);
    return data;
  }
  const lookup = (path) => records.get(singletons.get(path) ?? path);
  return fixture(workspace, {
    records,
    contexts: [settlementContext],
    reset() {
      records.clear();
      singletons.clear();
    },
    lookup,
    async post(operation, { args: [contractId], body, now, path }) {
      if (operation === 'signContractFreightSettlement') {
        const { signoff_id } = body;
        const response = await fetch(
          new URL(
            `/cargo-signoff-confirmations/${encodeURIComponent(signoff_id)}/settlement-facts`,
            waybill,
          ),
        );
        if (!response.ok) throw missing();
        const facts = await response.json();
        const penalty_minor = Math.min(
          facts.freightMinor,
          facts.dailyPenaltyMinor * facts.lateDays,
        );
        const id = `${signoff_id.replace(/-signed$/, '')}-settle`;
        const href = `/freight-settlements/${id}`;
        if (records.has(href)) throw conflict();
        return put(
          href,
          {
            id,
            signoff_id,
            signed_at: now,
            penalty_minor,
            payable_minor: facts.freightMinor - penalty_minor,
          },
          {
            'ev:upstream': [
              {
                href: `/cargo-signoff-confirmations/${encodeURIComponent(signoff_id)}`,
                name: 'confirmation.cargo-signoff',
              },
            ],
            'ev:request-freight-payment': link(`${href}/freight-payment`),
            'ev:request-invoice': link(`${href}/invoice`),
          },
        );
      }
      const base = `/freight-settlements/${contractId}`;
      const ledger = lookup(base);
      if (!ledger) throw missing();
      const kind = operation.endsWith('Invoice')
        ? 'invoice'
        : 'freight-payment';
      const tag = ledger.id.replace(/-settle$/, '');
      const bill = kind === 'invoice';
      if (lookup(path)) throw conflict();
      if (operation.startsWith('requestRequest')) {
        if (bill && !lookup(`${base}/freight-payment/confirmation`))
          throw conflict();
        const id = `${tag}-${bill ? 'invoice' : 'bill'}`;
        const href = `/${kind}-requests/${id}`;
        singletons.set(path, href);
        return put(
          href,
          {
            id,
            started_at: now,
            expired_at: addHours(now, bill ? 48 : 24),
            requestState: 'open',
          },
          {
            'ev:contract': link(base),
            [`ev:confirm-${kind}`]: link(`${path}/confirmation`),
          },
        );
      }
      const request = lookup(`${base}/${kind}`);
      requireWindow(request, now);
      const id = `${tag}-${bill ? 'issued' : 'paid'}`;
      const href = `/${kind}-confirmations/${id}`;
      singletons.set(path, href);
      const paid = lookup(`${base}/freight-payment/confirmation`);
      return put(
        href,
        {
          id,
          confirmed_at: now,
          ...(bill
            ? {
                invoice_number: body.invoice_number,
                invoiced_minor: paid.paid_minor,
              }
            : { paid_minor: ledger.payable_minor }),
        },
        {
          'ev:contract': link(base),
          'ev:request': [
            { href: request._links.self.href, name: `request.${kind}` },
          ],
          ...(!bill && { 'ev:request-invoice': link(`${base}/invoice`) }),
        },
      );
    },
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  console.log(
    `settlement-service: ${await listen(createSettlementService(process.env.WAYBILL_URL ?? waybillRoot), Number(process.env.PORT ?? 8092))}`,
  );
