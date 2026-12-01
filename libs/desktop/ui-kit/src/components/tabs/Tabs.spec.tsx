import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { Tabs, TabsList, TabsTrigger, TabsContent } from './Tabs';

it('links tabs to panels and follows keyboard focus', async () => {
  render(
    <Tabs defaultValue="one">
      <TabsList variant="underline" aria-label="视图">
        <TabsTrigger value="one">一</TabsTrigger>
        <TabsTrigger value="two">二</TabsTrigger>
      </TabsList>
      <TabsContent value="one">画布</TabsContent>
      <TabsContent value="two">台账</TabsContent>
    </Tabs>,
  );
  const first = screen.getByRole('tab', { name: '一' });
  first.focus();
  fireEvent.keyDown(first, { key: 'ArrowRight' });
  await vi.waitFor(() =>
    expect(screen.getByRole('tabpanel', { name: '二' })).toHaveTextContent(
      '台账',
    ),
  );
  expect(screen.getByRole('tab', { name: '二' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
});
