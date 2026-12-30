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
      </div>

      {/* Station filters */}
      <div className="flex items-center gap-1 p-1 rounded-xl bg-[#ebe3d6] w-fit overflow-x-auto max-w-full">
        {STATIONS.map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStation(st)}
            className={`px-3 py-1.5 rounded-lg caption-3 whitespace-nowrap cursor-pointer ${
              station === st ? 'bg-[#fcfaf7] text-[#241b20] shadow-xs' : 'text-[#53424c] hover:text-[#241b20]'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {tickets.length === 0 ? (
        <EmptyState
          title={showCompleted ? 'No completed tickets yet' : 'Pass is clear'}
          description={showCompleted ? 'Completed kitchen tickets move here after expo marks them done.' : 'New orders placed from the floor will appear on this display immediately.'}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {tickets.map((t) => {
            const visibleItems = station === 'All' ? t.items : t.items.filter((i) => i.station === station);
            const doneCount = visibleItems.filter((i) => i.completed).length;

            const borderTone =
              t.priority === 'rush'
                ? 'border-[#c46b43]'
                : t.priority === 'vip'
                ? 'border-[#b7c296]'
                : 'border-[#4a3a43]';

            return (
              <article
                key={t.id}
                className={`rounded-2xl border-2 ${borderTone} bg-[#241b20] text-[#f8f4ee] overflow-hidden flex flex-col justify-between`}
              >
                <div>
                  <div className="px-5 py-4 bg-[#2f232a] border-b border-[#4a3a43] flex items-start justify-between gap-3">
                    <div>
                      <p className="heading-6 tabular-nums text-[#fcfaf7]">{t.tableLabel}</p>
                      <p className="caption-4 text-[#c8bcc2] tabular-nums mt-0.5">
                        {t.orderNumber} · {doneCount}/{visibleItems.length} plated
                      </p>
                    </div>
                    <div className="text-right">
                      <span
                        className={`caption-3 uppercase tracking-wide ${
                          t.priority === 'rush'
                            ? 'text-[#f2a684]'
                            : t.priority === 'vip'
                            ? 'text-[#c9d3a9]'
                            : 'text-[#dfd6da]'
                        }`}
                      >
                        {t.priority === 'standard' ? humanizeLabel(t.status) : `${t.priority} · ${humanizeLabel(t.status)}`}
                      </span>
                      <p className="caption-5 text-[#a5929d] mt-1 inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" strokeWidth={1.75} />
                        {formatTimeAgo(t.createdAt)}
                      </p>
                    </div>
                  </div>

                  <div className="p-4 space-y-2">
                    {visibleItems.map((item) => (
                      <button
                        key={item.orderItemId}
                        type="button"
                        onClick={() => updateTicket(t.id, { toggleOrderItemId: item.orderItemId })}
                        className={`w-full text-left rounded-xl px-3.5 py-3 border transition-colors cursor-pointer flex items-start gap-3 ${
                          item.completed
                            ? 'bg-[#2f232a]/60 border-[#3a2b34] opacity-65'
                            : 'bg-[#2f232a] border-[#4a3a43] hover:border-[#c46b43]'
                        }`}
                      >
                        <span
                          className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                            item.completed ? 'bg-[#7f8566] border-[#7f8566] text-[#181216]' : 'border-[#7c6472]'
                          }`}
                        >
                          {item.completed && <Check className="w-3.5 h-3.5" strokeWidth={2.5} />}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className={`body-2 ${item.completed ? 'line-through text-[#a5929d]' : 'text-[#fcfaf7]'}`}>
                            <span className="tabular-nums font-bold mr-1.5">{item.quantity}×</span>
                            {item.name}
                          </p>
                          <p className="caption-5 text-[#b5a4ad] mt-0.5">
                            {item.station}
                            {item.notes ? ` · ${item.notes}` : ''}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {t.status !== 'completed' && (
                  <div className="p-4 pt-2 grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => updateTicket(t.id, { status: 'preparing' })}
                      className={`py-2.5 px-2 rounded-lg button-xsm cursor-pointer transition-colors ${
                        t.status === 'preparing' ? 'bg-[#a4512d] text-[#fcfaf7]' : 'bg-[#3a2b34] text-[#dfd6da] hover:bg-[#4a3a43]'
                      }`}
                    >
                      Preparing
                    </button>
                    <button
                      type="button"
                      onClick={() => updateTicket(t.id, { status: 'ready' })}
                      className={`py-2.5 px-2 rounded-lg button-xsm cursor-pointer transition-colors ${
                        t.status === 'ready' ? 'bg-[#5c6247] text-[#fcfaf7]' : 'bg-[#3a2b34] text-[#dfd6da] hover:bg-[#4a3a43]'
                      }`}
                    >
                      Ready
                    </button>
                    <button
                      type="button"
                      onClick={() => updateTicket(t.id, { status: 'completed' })}
                      className="py-2.5 px-2 rounded-lg button-xsm bg-[#fcfaf7] text-[#241b20] hover:bg-[#ebe3d6] cursor-pointer transition-colors"
                    >
                      Bump
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
