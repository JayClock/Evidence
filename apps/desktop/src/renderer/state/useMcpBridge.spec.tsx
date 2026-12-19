import { renderHook, waitFor } from '@testing-library/react';
import { it, describe, expect } from 'vitest';
import { installDesktopApi } from '@evidence/desktop-testing/desktopApi';
import { useMcpBridge } from './useMcpBridge';
describe('useMcpBridge', () => {
  it('returns null when the canvas is not laid out', async () => {
    const api = installDesktopApi();

    renderHook(useMcpBridge);

    api.mcpMock.request({
      requestId: 'rect',
      method: 'get_capture_rect',
      payload: null,
    });
    await waitFor(() => expect(api.mcpMock.responses).toHaveLength(1));
    const [response] = api.mcpMock.responses;

    expect(response).toMatchObject({ success: true, result: null });
  });

  it('rejects an unknown method without hanging the caller', async () => {
    const api = installDesktopApi();

    renderHook(useMcpBridge);

    api.mcpMock.request({
      requestId: 'req-unknown',
      method: 'run_stage_gate' as never,
      payload: null,
    });

    await waitFor(() => {
      expect(api.mcpMock.responses).toHaveLength(1);
    });
    expect(api.mcpMock.responses[0]).toMatchObject({
      success: false,
      error: { code: 'INTERNAL_ERROR' },
    });
  });

  it('toggles screenshot mode on the body element', async () => {
    const api = installDesktopApi();

    renderHook(useMcpBridge);

    api.mcpMock.setCaptureMode(true);

    await waitFor(() => {
      expect(document.body.dataset.evidenceCapture).toBe('true');
    });

    api.mcpMock.setCaptureMode(false);

    await waitFor(() => {
      expect(document.body.dataset.evidenceCapture).toBe('false');
    });
  });
});
