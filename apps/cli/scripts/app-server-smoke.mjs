import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

function frames(stdout) {
  const replies = [];
  for (let offset = 0; offset < stdout.length; ) {
    const separator = stdout.indexOf('\r\n\r\n', offset);
    assert(separator > offset, 'missing Content-Length header');
    const header = /^Content-Length: (\d+)$/.exec(
      stdout.toString('ascii', offset, separator),
    );
    assert(header, 'invalid Content-Length header');
    const end = separator + 4 + Number(header[1]);
    assert(end <= stdout.length, 'truncated response');
    replies.push(JSON.parse(stdout.toString('utf8', separator + 4, end)));
    offset = end;
  }
  return replies;
}

export function checkAppServer(executable, args, { cwd, env, buildId }) {
  const version = { major: 4, minor: 0 };
  const request = (id, method, params) =>
    JSON.stringify({ jsonrpc: '2.0', id, method, params });
  const initialize = request('采购', 'initialize', { version, buildId });
  const old = request('old', 'initialize', { version: { major: 3, minor: 0 } });
  const wrongBuild = request('wrong-build', 'initialize', {
    version,
    buildId: 'mismatched-smoke-build',
  });
  const run = (input, status) => {
    const result = spawnSync(executable, [...args, 'app-server', '--stdio'], {
      cwd,
      env,
      input,
      timeout: 15000,
    });
    assert.ifError(result.error);
    const replies = frames(result.stdout);
    assert.equal(
      result.status,
      status,
      result.stderr.toString() ||
        replies
          .map((reply) => reply.error?.data?.code)
          .filter(Boolean)
          .join(', '),
    );
    return replies;
  };
  const input = [
    old,
    wrongBuild,
    initialize,
    request('shutdown', 'shutdown', {}),
  ]
    .map((json) => `Content-Length: ${Buffer.byteLength(json)}\r\n\r\n${json}`)
    .join('');
  const [versionError, buildError, ready, shutdown] = run(input, 0);
  assert.equal(versionError.error.data.code, 'PROTOCOL_VERSION_MISMATCH');
  assert.equal(buildError.error.data.code, 'BUILD_MISMATCH');
  assert.equal(ready.id, '采购');
  assert.deepEqual(ready.result.version, version);
  assert.equal(ready.result.maxFrameBytes, 4 * 1024 * 1024);
  assert.equal(ready.result.capabilities.includes('workspace.detach'), false);
  assert.equal(ready.result.capabilities.includes('story.read'), true);
  assert.equal(ready.result.capabilities.includes('story.project'), false);
  if (buildId) assert.equal(ready.result.buildId, buildId);
  assert.deepEqual(shutdown.result, {});
  const [legacy] = run(`${old}\n`, 1);
  assert.equal(legacy.error.data.code, 'PROTOCOL_VERSION_MISMATCH');
}
