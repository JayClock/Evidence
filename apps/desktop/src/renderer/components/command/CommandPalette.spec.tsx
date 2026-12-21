import { useState } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Save, ShieldCheck } from 'lucide-react';

import { CommandPalette } from './CommandPalette';
import { commandKeys } from '@evidence/desktop-ui-kit';
import type { CommandItem } from '../../state/commandRegistry';

const commands: readonly CommandItem[] = [
  {
    id: '74adce6c-ee56-5704-ad3e-9e51306f8f84',
    title: '保存模型',
    subtitle: '保存当前画布修改',
    category: 'model',
    keys: commandKeys.flush,
    icon: Save,
    keywords: ['save'],
    perform: () => undefined,
  },
  {
    id: '50cc2f27-2bd5-5c7b-a3c5-d2cc32ca8fcb',
    title: '重做',
    category: 'model',
    icon: ShieldCheck,
    disabled: true,
    perform: () => undefined,
  },
  {
    id: '6d2432ee-5c00-5b9e-a168-c08148ada3a3',
    title: '铺设业务凭证',
    category: 'model',
    perform: () => undefined,
  },
];

const Harness = ({
  onOpenChange = vi.fn(),
  onFocusTarget = vi.fn(),
}: {
  onOpenChange?: (open: boolean) => void;
  onFocusTarget?: (nodeId: string) => void;
}) => {
  const [open, setOpen] = useState(true);
  return (
    <CommandPalette
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        setOpen(next);
      }}
      commands={commands}
      targets={[
        {
          id: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
          label: '采购合同',
          category: '凭证',
          path: ['采购上下文'],
        },
      ]}
      onFocusTarget={onFocusTarget}
    />
  );
};

describe('CommandPalette', () => {
  it('opens as a menu of grouped actions', () => {
    render(<Harness />);

    expect(
      screen.getByRole('dialog', { name: '快速命令' }),
    ).toBeInTheDocument();
    expect(screen.getByText('核心操作')).toBeInTheDocument();
    expect(screen.getByText('保存模型')).toBeInTheDocument();
    expect(screen.getByText('保存当前画布修改')).toBeInTheDocument();
    expect(screen.getByText(/^(?:Ctrl|⌘)$/)).toBeInTheDocument();
  });

  it('keeps business objects out of an empty query', () => {
    render(<Harness />);

    expect(screen.queryByText('业务对象')).toBeNull();
    expect(screen.queryByText('采购合同')).toBeNull();
  });

  it('searches objects and actions with the same query', () => {
    render(<Harness />);

    fireEvent.change(screen.getByLabelText('搜索命令或业务对象'), {
      target: { value: '采购' },
    });

    expect(screen.getByText('业务对象')).toBeInTheDocument();
    expect(screen.getByText('采购合同')).toBeInTheDocument();
    expect(screen.queryByText('保存模型')).toBeNull();
  });

  it('runs a command and dismisses the palette first', async () => {
    const onOpenChange = vi.fn();

    render(<Harness onOpenChange={onOpenChange} />);

    fireEvent.click(screen.getByRole('option', { name: /铺设业务凭证/ }));

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });

  it('cannot run a disabled row', () => {
    const onOpenChange = vi.fn();

    render(<Harness onOpenChange={onOpenChange} />);

    fireEvent.click(screen.getByRole('option', { name: /重做/ }));

    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('jumps to the object the row names', async () => {
    const onFocusTarget = vi.fn();

    render(<Harness onFocusTarget={onFocusTarget} />);

    fireEvent.change(screen.getByLabelText('搜索命令或业务对象'), {
      target: { value: '采购合同' },
    });
    fireEvent.click(screen.getByRole('option', { name: /采购合同/ }));

    await waitFor(() =>
      expect(onFocusTarget).toHaveBeenCalledWith(
        '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
      ),
    );
  });

  it('clears an unsuccessful query on the first Escape and closes on the second', () => {
    render(<Harness />);
    const input = screen.getByLabelText('搜索命令或业务对象');
    fireEvent.change(input, { target: { value: '没有匹配项' } });
    expect(screen.getByText(/可搜索命令名称/)).toBeVisible();
    fireEvent.keyDown(input, { key: 'Enter' });
    fireEvent.keyDown(input, { key: 'Escape', isComposing: true });
    expect(input).toHaveValue('没有匹配项');
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(input).toHaveValue('');
    fireEvent.keyDown(input, { key: 'Escape', repeat: true });
    expect(input).toBeInTheDocument();
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(input).not.toBeInTheDocument();
  });

  it('commits the available result once, after the focus scope has closed', async () => {
    const onFocusTarget = vi.fn(() => {
      expect(screen.queryByRole('dialog', { name: '快速命令' })).toBeNull();
    });
    render(<Harness onFocusTarget={onFocusTarget} />);
    const input = screen.getByLabelText('搜索命令或业务对象');
    fireEvent.change(input, { target: { value: '采购合同' } });
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true });
    fireEvent.keyDown(input, { key: 'Enter', repeat: true });
    expect(input).toBeInTheDocument();
    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() => expect(onFocusTarget).toHaveBeenCalledOnce());
  });

  it('shows the trail that disambiguates same-named objects', () => {
    render(<Harness />);

    fireEvent.change(screen.getByLabelText('搜索命令或业务对象'), {
      target: { value: '采购' },
    });

    expect(screen.getByText('采购上下文 · 凭证')).toBeInTheDocument();
  });
});
