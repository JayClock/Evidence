import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import {
  addHours,
  conflict,
  Rejected,
  fixture,
  hal,
  link,
  listen,
  missing,
} from '../../../tools/examples/http-fixture.mjs';

export const workspace = 'examples/freight-dispatch';
const stubs = JSON.parse(
  readFileSync(new URL('stubs.json', import.meta.url), 'utf8'),
);
export const upstreamContexts = Object.keys(stubs);
export const waybillRoot = new URL(stubs[upstreamContexts[0]]);
export const day = 86_400_000;
const rel = (key, href) => [`ev:${key}`, link(href)];
const stepByKind = {
  dispatch: ['dispatch', 'matched'],
  loading: ['load', 'loaded'],
  unloading: ['unload', 'arrived'],
  'cargo-signoff': ['ask-signoff', 'signed'],
};

export function createWaybillService({ capacityAvailable = () => true } = {}) {
  const records = new Map();
  const facts = new Map();
  const singleton = new Map();
  function put(href, fields, links) {
    const record = hal(href, fields, Object.fromEntries(links));
    records.set(href, record);
    return record;
  }
  const byPath = (path) => records.get(singleton.get(path) ?? path);
  return fixture(workspace, {
    records,
    contexts: upstreamContexts,
    reset() {
      records.clear();
      facts.clear();
      singleton.clear();
    },
    lookup: byPath,
    extra(req, res, path, send) {
      const key =
        /^\/cargo-signoff-confirmations\/([^/]+)\/settlement-facts$/.exec(
          path,
        )?.[1];
      if (!key || req.method !== 'GET') return false;
      if (!facts.has(key)) throw missing();
      send(res, 200, facts.get(key));
      return true;
    },
    post(operation, { path, args: [parentId], body, now }) {
      const onTime = 'on-time-settlement';
      const from = `/load-offers/${parentId}`;
      const waybillPath = `/waybills/${parentId}`;
      if (operation === 'openRfpLoadOffer') {
        const id = `${onTime}-post-load`;
        const href = `/load-offers/${id}`;
        return put(
          href,
          { id, ...body, started_at: now, expired_at: addHours(now, 24) },
          [rel('propose-freight-quote', `${href}/freight-quote`)],
        );
      }
      if (operation === 'proposeProposalFreightQuote') {
        if (!byPath(from)) throw missing();
        const id = `${onTime}-quote`;
        const href = `/freight-quotes/${id}`;
        singleton.set(path, href);
        return put(
          href,
          { id, ...body, started_at: now, expired_at: addHours(now, 12) },
          [rel('rfp', from), rel('sign-waybill', `${path}/waybills`)],
        );
      }
      if (operation === 'sign-from-proposal.freight-quoteContractWaybill') {
        const quote = byPath(`${from}/freight-quote`);
        if (!quote) throw missing();
        const id = `${onTime}-waybill`;
        const href = `/waybills/${id}`;
        return put(
          href,
          {
            id,
            ...body,
            signed_at: now,
            freight_minor:
              Number(body.base_minor) + Number(body.surcharge_minor),
          },
          [
            rel('proposal', quote._links.self.href),
            ...Object.keys(stepByKind).map((kind) =>
              rel(`request-${kind}`, `${href}/${kind}`),
            ),
          ],
        );
      }
      const waybill = byPath(waybillPath);
      if (!waybill) throw missing();
      const kind = path.split('/')[3];
      if (!Object.hasOwn(stepByKind, kind)) throw missing();
      if (singleton.has(path)) throw conflict();
      const submitted = path.endsWith('/confirmation');
      if (submitted && kind === 'dispatch' && !capacityAvailable()) {
        const error = new Rejected(409, 'capability.rejected');
        error.capabilityRef = {
          roleRef: 'aef1158a-db1d-5eee-baea-614152695b54',
          operation: 'match_capacity',
          errorCode: 'NO_CAPACITY',
          retryable: false,
        };
        throw error;
      }
      const lateDays = Math.max(
        0,
        Math.ceil((Date.parse(now) - Date.parse(waybill.deliver_by)) / day),
      );
      const branch =
        lateDays > 0 &&
        ['unloading', 'cargo-signoff'].includes(kind) &&
        (submitted || kind === 'cargo-signoff')
          ? 'late-settlement'
          : onTime;
      const id = `${branch}-${stepByKind[kind][Number(submitted)]}`;
      const parent = `${waybillPath}/${kind}`;
      if (!submitted) {
        const href = `/${kind}-requests/${id}`;
        singleton.set(path, href);
        return put(
          href,
          {
            id,
            started_at: now,
            expired_at:
              kind === 'unloading' ? waybill.deliver_by : addHours(now, 24),
            ...(kind !== 'dispatch' && { requestState: 'open' }),
          },
          [
            rel('contract', waybillPath),
            rel(`confirm-${kind}`, `${path}/confirmation`),
          ],
        );
      }
      const request = byPath(parent);
      if (!request) throw missing();
      const href = `/${kind}-confirmations/${id}`;
      const links = [
        rel('contract', waybillPath),
        [
          'ev:request',
          [{ href: request._links.self.href, name: `request.${kind}` }],
        ],
      ];
      const next = {
        dispatch: 'loading',
        loading: 'unloading',
        unloading: 'cargo-signoff',
      }[kind];
      if (next) links.push(rel(`request-${next}`, `${waybillPath}/${next}`));
      if (['unloading', 'cargo-signoff'].includes(kind))
        links.push(rel('sign-freight-settlement', '/freight-settlements'));
      if (kind === 'cargo-signoff') {
        const arrived = byPath(
          `/${'unloading'}-confirmations/${branch}-arrived`,
        );
        if (!arrived) throw missing();
        facts.set(id, {
          freightMinor: waybill.freight_minor,
          dailyPenaltyMinor: waybill.daily_penalty_minor,
          lateDays: arrived.late_days,
        });
      }
      singleton.set(path, href);
      return put(
        href,
        {
          id,
          ...body,
          confirmed_at: now,
          ...(kind === 'dispatch' && { dispatch_id: 'dispatch-381' }),
          ...(kind === 'unloading' && { late_days: lateDays }),
        },
        links,
      );
    },
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  console.log(
    `waybill-service: ${await listen(createWaybillService(), Number(process.env.PORT ?? waybillRoot.port))}`,
  );
