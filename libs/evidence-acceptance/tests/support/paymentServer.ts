import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

export async function withPaymentServer<T>(
  fault: string,
  run: (host: string) => Promise<T>,
): Promise<T> {
  const agreements = new Set<string>();
  const totals = new Map<string, number>();
  const server = createServer(async (req, res) => {
    const reply = (status: number, body: object) =>
      res
        .writeHead(status, { 'content-type': 'application/json' })
        .end(JSON.stringify(body));
    const created = (href: string, body: object) => {
      res.setHeader('location', href);
      reply(201, { ...body, _links: { self: { href } } });
    };
    if (req.method !== 'POST') {
      reply(404, {});
      return;
    }
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = JSON.parse(Buffer.concat(chunks).toString());
    const clock = String(req.headers['x-evidence-asof']);
    const [, collection, agreement, payments, request, action] =
      req.url!.split('/');
    if (collection === 'agreements' && !agreement) {
      agreements.add(body.id);
      created('/agreements/' + body.id, {
        id: body.id,
        signed_at: fault === 'clock' ? '2000-01-01T00:00:00Z' : clock,
        ...(fault === 'extra-field' && { extra: true }),
      });
    } else if (
      agreements.has(agreement!) &&
      payments === 'payments' &&
      !request
    ) {
      totals.set(req.url + '/' + body.id, body.quantity * body.unit_price);
      const expiry = new Date(Date.parse(clock) + 86400000)
        .toISOString()
        .replace('.000Z', 'Z');
      created(req.url + '/' + body.id, {
        ...body,
        started_at: clock,
        expired_at: expiry,
      });
    } else if (
      action === 'confirmation' &&
      totals.has(req.url!.slice(0, -'/confirmation'.length))
    ) {
      if ('total_amount' in body && fault !== 'accept-derived') {
        reply(422, { error: 'INVALID_INPUT' });
        return;
      }
      const amount = totals.get(req.url!.slice(0, -'/confirmation'.length))!;
      created('/payments/' + body.id, {
        id: body.id,
        confirmed_at: clock,
        total_amount: amount + (fault === 'amount' ? 1 : 0),
      });
    } else reply(404, {});
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    return await run(
      'http://127.0.0.1:' + (server.address() as AddressInfo).port,
    );
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}
