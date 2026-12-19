/** Loopback transport only. The CLI owns standalone sessions and tool execution. */
export { EvidenceMcpError } from './types.js';
export type * from './types.js';
export { startEvidenceMcpHttp } from './server/loopbackHttp.js';
export { MCP_HTTP_URL_ENV, MCP_BEARER_TOKEN_ENV } from './cli.js';
