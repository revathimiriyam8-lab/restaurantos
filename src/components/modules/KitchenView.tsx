import React, { useState } from 'react';
import { Check, Clock } from 'lucide-react';
import type { Ingredient, KitchenStation, KitchenTicket, OrderRecord, TicketStatus, WorkspaceBootstrap } from '../../types';
import { apiRequest, formatTimeAgo, humanizeLabel } from '../../lib/api';
import { EmptyState } from '../ui';

const STATIONS: Array<'All' | KitchenStation> = ['All', 'Hot Line', 'Cold Station', 'Pastry', 'Bar'];

export function KitchenView({
  data,
  onUpdate,
  notify,
}: {
  data: WorkspaceBootstrap;
  onUpdate: (patch: Partial<WorkspaceBootstrap>) => void;
  notify: (type: 'success' | 'error', message: string) => void;
}) {
  const [station, setStation] = useState<'All' | KitchenStation>('All');
  const [showCompleted, setShowCompleted] = useState(false);

  const tickets = data.kitchenTickets.filter((t) => {
    if (!showCompleted && t.status === 'completed') return false;
    if (showCompleted && t.status !== 'completed') return false;
    if (station !== 'All' && !t.items.some((i) => i.station === station)) return false;
    return true;
  });

  async function updateTicket(ticketId: string, body: { status?: TicketStatus; toggleOrderItemId?: string }) {
    try {
      const res = await apiRequest<{ ticket: KitchenTicket; orders: OrderRecord[]; ingredients: Ingredient[] }>(
        `/api/kitchen/${ticketId}`,
        { method: 'PUT', body: JSON.stringify(body) }
      );
      onUpdate({
        kitchenTickets: data.kitchenTickets.map((t) => (t.id === res.ticket.id ? res.ticket : t)),
        orders: res.orders,
        ingredients: res.ingredients,
      });
      if (body.status) {
        notify('success', `Ticket ${res.ticket.orderNumber} marked ${humanizeLabel(body.status)}. Order status synced.`);
      }
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to update kitchen ticket.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="caption-2 text-[#6d5b65]">High contrast line view · Item checks and ticket status sync straight to front of house orders</p>
          <h1 className="heading-3 text-[#241b20] mt-1">Kitchen display</h1>
        </div>
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#ebe3d6]">
          <button
            type="button"
            onClick={() => setShowCompleted(false)}
            className={`px-3 py-1.5 rounded-lg caption-3 cursor-pointer ${!showCompleted ? 'bg-[#45343e] text-[#fcfaf7]' : 'text-[#53424c]'}`}
          >
            Active ({data.kitchenTickets.filter((t) => t.status !== 'completed').length})
          </button>
          <button
            type="button"
            onClick={() => setShowCompleted(true)}
            className={`px-3 py-1.5 rounded-lg caption-3 cursor-pointer ${showCompleted ? 'bg-[#45343e] text-[#fcfaf7]' : 'text-[#53424c]'}`}
          >
            Completed ({data.kitchenTickets.filter((t) => t.status === 'completed').length})
          </button>
        </div>
