import type { OutgoingHttpHeaders } from 'node:http';

interface ObservedRequest {
  method: string;
  path: string;
}

interface Services {
  sourcing: string;
  procurement: string;
  calls: ObservedRequest[];
  injected: ObservedRequest[];
}

interface PaymentServerOptions {
  split?: boolean;
  asynchronous?: boolean;
  templatedResult?: boolean;
  relativeContractLocation?: boolean;
  seededAgreement?: { id: string; signed_at: string };
  strictAuth?: boolean;
  idempotency?: boolean;
  change?: (
    call: ObservedRequest,
    status: number,
    body: Buffer,
  ) =>
    | { status: number; body: Buffer; headers?: OutgoingHttpHeaders }
    | null
    | undefined;
}

export function paymentProfiles(): {
  primary: Record<string, { actor: string }>;
  foreign: Record<string, { actor: string }>;
};

export function startPaymentServer(
  fault: string,
  options?: PaymentServerOptions,
): Promise<Services & { url: string; close: () => Promise<void> }>;

export function withPaymentServer<T>(
  fault: string,
  run: (host: string, services: Services) => T | Promise<T>,
  options?: PaymentServerOptions,
): Promise<T>;
