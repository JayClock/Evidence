import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { installDesktopApi } from '@evidence-poc/desktop-testing/desktopApi';
import { IngestDraftModal } from './IngestDraftModal';

const submit = () =>
  fireEvent.click(
    screen.getByRole('button', { name: '创建并在画布中 AI 起草' }),
  );
const drop = (files: File[]) =>
  fireEvent.drop(screen.getByRole('button', { name: /选择文件或拖放/ }), {
    dataTransfer: { types: ['Files'], files },
  });
const source = () => screen.getByRole('textbox', { name: '业务原文' });
const enterSource = (value: string) =>
  fireEvent.change(source(), { target: { value } });

const setup = ({ canceled = false } = {}) => {
  const api = installDesktopApi({
    createDialogResult: canceled
      ? { success: false, canceled: true }
      : { success: true, targetPath: '/models/new' },
  });
  const onClose = vi.fn();
  const onCreated = vi.fn();
  render(
    <IngestDraftModal
      projects={api.projects}
      onClose={onClose}
      onCreated={onCreated}
    />,
  );
  return { api, onClose, onCreated };
};

describe('IngestDraftModal', () => {
  it('loads a selected interface specification locally before creating the blank project', async () => {
    const { api, onClose, onCreated } = setup();
    const text = '{"openapi":"3.1.0"}';
    const input = screen.getByLabelText('选择业务文档');
    const clickPicker = vi.spyOn(input, 'click');
    fireEvent.click(screen.getByRole('button', { name: /选择文件或拖放/ }));
    expect(clickPicker).toHaveBeenCalledOnce();
    fireEvent.change(input, {
      target: { files: [new File([text], 'spec.JSON')] },
    });
    expect(await screen.findByText('已载入原文：spec.JSON')).toBeVisible();
    expect(source()).toHaveValue(text);
    expect(api.calls.create).toEqual([]);
    expect(api.calls.importedSource).toEqual([]);
    fireEvent.change(screen.getByLabelText('模型名称'), {
      target: { value: ' 接口验收 ' },
    });
    submit();
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(api.calls.create).toEqual([
      { targetPath: '/models/new', name: '接口验收', templateId: 'blank' },
    ]);
    expect(onCreated).toHaveBeenCalledOnce();
    expect(api.calls.importedSource).toEqual([text]);
  });

  it('opens the canvas with the original CSV after it is dropped', async () => {
    const { api } = setup();
    const text = '阶段,业务凭证\n履约,支付申请';
    drop([new File([text], 'blueprint.csv')]);
    expect(await screen.findByText('已载入原文：blueprint.csv')).toBeVisible();
    expect(source()).toHaveValue(text);
    submit();
    await waitFor(() => expect(api.calls.importedSource).toEqual([text]));
  });

  it.each([
    { files: [new File(['raw'], 'draft.pdf')], error: /不支持此文件格式/ },
    { files: [new File(['  '], 'draft.md')], error: /没有可读取的文本/ },
    {
      files: [new File([new Uint8Array([0xff])], 'draft.txt')],
      error: /UTF-8/,
    },
    {
      files: [
        Object.defineProperty(new File(['raw'], 'large.md'), 'size', {
          value: 20_000_001,
        }),
      ],
      error: /超过 20 MB/,
    },
    {
      files: [new File(['1'], '1.md'), new File(['2'], '2.md')],
      error: /请选择一个文件/,
    },
  ])(
    'keeps the previous text after an invalid file drop ($error)',
    async ({ files, error }) => {
      const { api } = setup();
      enterSource('保留原文');
      drop(files);
      expect(await screen.findByRole('alert')).toHaveTextContent(error);
      expect(source()).toHaveValue('保留原文');
      expect(api.calls.create).toEqual([]);
    },
  );

  it('keeps the pasted source after directory selection is canceled', async () => {
    const { api, onClose } = setup({ canceled: true });
    enterSource('甲乙双方签订采购协议。');
    submit();
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: '创建并在画布中 AI 起草' }),
      ).toBeEnabled(),
    );
    expect(api.calls.showCreateDialog).toBe(1);
    expect(api.calls.create).toEqual([]);
    expect(api.calls.openEditorWindow).toEqual([]);
    expect(source()).toHaveValue('甲乙双方签订采购协议。');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('requires business text and can fill the field from a sample', async () => {
    const { api } = setup();
    enterSource('   ');
    submit();
    expect(source()).toBeInvalid();
    expect(api.calls.showCreateDialog).toBe(0);
    fireEvent.click(
      screen.getByRole('button', { name: '合同条款：云服务采购' }),
    );
    expect((source() as HTMLTextAreaElement).value).toContain(
      '企业级云服务采购协议',
    );
    expect(source()).toBeValid();
    submit();
    await waitFor(() => expect(api.calls.importedSource).toHaveLength(1));
  });

  it('retries opening the created project with the same source after a window failure', async () => {
    const { api, onClose, onCreated } = setup();
    const open = vi
      .spyOn(api.projects, 'openEditorWindow')
      .mockRejectedValueOnce(new Error('无法打开工作台。'));
    enterSource('乙方确认交付后出具验收回执。');
    submit();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      '空白项目已创建。无法打开工作台。',
    );
    expect(source()).toHaveValue('乙方确认交付后出具验收回执。');
    fireEvent.click(
      screen.getByRole('button', { name: '重试在画布中 AI 起草' }),
    );
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(open).toHaveBeenCalledTimes(2);
    expect(api.calls.create).toHaveLength(1);
    expect(onCreated).toHaveBeenCalledOnce();
    expect(api.calls.importedSource).toEqual(['乙方确认交付后出具验收回执。']);
  });
});
