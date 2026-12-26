import type { Meta, StoryObj } from '@storybook/react';
import { MarkdownBody } from '../MarkdownBody/MarkdownBody';
import { TableScroll } from './TableScroll';

const meta: Meta<typeof TableScroll> = {
  title: 'Molecules/TableScroll',
  tags: ['autodocs'],
  component: TableScroll,
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'The box around a table. While the table is wider than the box, it scrolls sideways with a visible scrollbar, fades out on each side that hides something, and is a Tab stop with a name: Left and Right scroll it, Up and Down keep scrolling what is around. A table that fits has none of these.',
      },
    },
  },
  decorators: [(Story) => <div style={{ maxWidth: 'var(--size-chat-min)' }}><MarkdownBody><Story /></MarkdownBody></div>],
};
export default meta;
type Story = StoryObj<typeof TableScroll>;

const table = (columns: string[]) => (
  <table>
    <thead>
      <tr>{columns.map((c) => <th key={c}>{c}</th>)}</tr>
    </thead>
    <tbody>
      {[1, 2, 3].map((row) => (
        <tr key={row}>{columns.map((c) => <td key={c} style={{ whiteSpace: 'nowrap' }}>{c} {row}</td>)}</tr>
      ))}
    </tbody>
  </table>
);

export const Fits: Story = {
  render: () => <TableScroll label="Table, scrolls sideways">{table(['Item', 'Owner', 'State'])}</TableScroll>,
};

export const Scrolls: Story = {
  render: () => (
    <TableScroll label="Table, scrolls sideways">
      {table(['Item', 'Owner', 'Room', 'Start', 'End', 'Length', 'Seats', 'Price', 'Material', 'State', 'Priority', 'Notes'])}
    </TableScroll>
  ),
};
