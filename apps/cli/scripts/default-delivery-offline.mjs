import { appendFileSync } from 'node:fs';
import { Socket } from 'node:net';

// Loaded only by the release smoke subprocesses doing local delivery work.
// Catch transport attempts even when no backend address is configured, or the
// caller catches a rejected request (stdout/stderr alone would miss it).
Socket.prototype.connect = function denyNetwork() {
  appendFileSync(process.env.EVIDENCE_SMOKE_REQUESTS, 'outbound socket\n');
  throw new Error(
    'SMOKE_UNEXPECTED_NETWORK: local delivery attempted to connect',
  );
};
