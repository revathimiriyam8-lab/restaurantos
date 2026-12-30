import React, { useMemo, useState } from 'react';
import { Download, Minus, Plus, Printer, Search, Trash2 } from 'lucide-react';
import type {
  Ingredient,
  KitchenTicket,
  OrderRecord,
  OrderStatus,
  PaymentMethod,
  RestaurantTable,
  TicketPriority,
  WorkspaceBootstrap,
} from '../../types';
import { apiRequest, downloadAuthenticatedFile, formatCurrency, formatTimeAgo, humanizeLabel } from '../../lib/api';
import { EmptyState, inputClass, labelClass, Modal, PrimaryButton, StatusLabel } from '../ui';

interface DraftLine {
  menuItemId: string;
  quantity: number;
  notes: string;
}

export function OrdersView({
  data,
  initialTableId,
  onClearInitialTable,
  onUpdate,
  notify,
}: {
  data: WorkspaceBootstrap;
  initialTableId: string | null;
  onClearInitialTable: () => void;
  onUpdate: (patch: Partial<WorkspaceBootstrap>) => void;
  notify: (type: 'success' | 'error', message: string) => void;
}) {
  const sym = data.settings.currencySymbol;
  const [tab, setTab] = useState<'active' | 'history'>('active');
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(Boolean(initialTableId));
  const [payOrder, setPayOrder] = useState<OrderRecord | null>(null);
  const [receiptOrder, setReceiptOrder] = useState<OrderRecord | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('card_simulated');

  // New order builder state
  const [orderType, setOrderType] = useState<'dine_in' | 'takeout'>('dine_in');
  const [tableId, setTableId] = useState<string>(initialTableId ?? '');
  const [guestName, setGuestName] = useState('');
  const [priority, setPriority] = useState<TicketPriority>('standard');
  const [orderNotes, setOrderNotes] = useState('');
  const [draftLines, setDraftLines] = useState<DraftLine[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const menuById = useMemo(() => new Map(data.menuItems.map((m) => [m.id, m])), [data.menuItems]);
  const availableMenu = data.menuItems.filter((m) => m.available);

  const draftTotals = useMemo(() => {
    const subtotal = draftLines.reduce((sum, l) => {
      const item = menuById.get(l.menuItemId);
      return sum + (item ? item.price * l.quantity : 0);
    }, 0);
    const tax = subtotal * (data.settings.taxRate / 100);
    const service = subtotal * (data.settings.serviceChargeRate / 100);
    return { subtotal, tax, service, total: subtotal + tax + service };
  }, [draftLines, menuById, data.settings]);

  const list = data.orders.filter((o) => {
    const inTab = tab === 'active'
      ? !['completed', 'cancelled'].includes(o.status)
      : ['completed', 'cancelled'].includes(o.status);
    if (!inTab) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      o.orderNumber.toLowerCase().includes(q) ||
      o.guestName.toLowerCase().includes(q) ||
      (o.tableNumber ?? '').toLowerCase().includes(q)
    );
  });

  function addMenuItemToDraft(menuItemId: string) {
    setDraftLines((prev) => {
      const idx = prev.findIndex((p) => p.menuItemId === menuItemId);
      if (idx !== -1) {
        return prev.map((p, i) => (i === idx ? { ...p, quantity: p.quantity + 1 } : p));
      }
      return [...prev, { menuItemId, quantity: 1, notes: '' }];
    });
  }

  function adjustQty(menuItemId: string, delta: number) {
    setDraftLines((prev) =>
      prev
        .map((p) => (p.menuItemId === menuItemId ? { ...p, quantity: p.quantity + delta } : p))
        .filter((p) => p.quantity > 0)
    );
  }

  async function submitOrder(e: React.FormEvent) {
    e.preventDefault();
    if (draftLines.length === 0) {
      notify('error', 'Add at least one menu item before firing the order.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiRequest<{
        order: OrderRecord;
        ticket: KitchenTicket;
        tables: RestaurantTable[];
        ingredients: Ingredient[];
        lowStockCount: number;
      }>('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          type: orderType,
          tableId: orderType === 'dine_in' ? tableId || null : null,
          guestName: guestName.trim() || undefined,
          priority,
          notes: orderNotes.trim(),
          items: draftLines,
        }),
      });
      onUpdate({
        orders: [res.order, ...data.orders],
        kitchenTickets: [res.ticket, ...data.kitchenTickets],
        tables: res.tables,
        ingredients: res.ingredients,
      });
      setDraftLines([]);
      setGuestName('');
      setOrderNotes('');
      setTableId('');
      setCreateOpen(false);
      onClearInitialTable();
      notify('success', `Order ${res.order.orderNumber} sent to kitchen. Recipe stock updated (${res.lowStockCount} low stock).`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to place order.');
    } finally {
      setSubmitting(false);
    }
  }

  async function updateOrderStatus(order: OrderRecord, status: OrderStatus) {
    try {
      const res = await apiRequest<{
        order: OrderRecord;
        tickets: KitchenTicket[];
        tables: RestaurantTable[];
        ingredients: Ingredient[];
      }>(`/api/orders/${order.id}`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      });
      onUpdate({
        orders: data.orders.map((o) => (o.id === res.order.id ? res.order : o)),
        kitchenTickets: res.tickets,
        tables: res.tables,
        ingredients: res.ingredients,
      });
      notify('success', `${order.orderNumber} updated to ${humanizeLabel(status)}.`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Could not update order.');
    }
  }

  async function settleSimulatedPayment() {
    if (!payOrder) return;
    try {
      const res = await apiRequest<{
        order: OrderRecord;
        tickets: KitchenTicket[];
        tables: RestaurantTable[];
        ingredients: Ingredient[];
      }>(`/api/orders/${payOrder.id}`, {
        method: 'PUT',
        body: JSON.stringify({ recordPayment: true, paymentMethod }),
      });
      onUpdate({
        orders: data.orders.map((o) => (o.id === res.order.id ? res.order : o)),
        kitchenTickets: res.tickets,
        tables: res.tables,
        ingredients: res.ingredients,
      });
      notify('success', `Recorded simulated payment for ${payOrder.orderNumber}. Moved to history.`);
      setPayOrder(null);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Could not record payment.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="caption-2 text-[#6d5b65]">Simulated local orders and payment records · Auto linked to kitchen tickets & inventory</p>
          <h1 className="heading-3 text-[#241b20] mt-1">Order management</h1>
        </div>
        <div className="flex items-center gap-2">
          <PrimaryButton
            variant="secondary"
            onClick={() => downloadAuthenticatedFile('/api/export/orders', 'restaurantos-orders.csv').catch((e) => notify('error', e.message))}
          >
            <Download className="w-4 h-4" strokeWidth={1.75} />
            Export CSV
          </PrimaryButton>
          <PrimaryButton variant="accent" onClick={() => setCreateOpen(true)}>
            <Plus className="w-4 h-4" strokeWidth={2} />
            Create order
          </PrimaryButton>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#ebe3d6] w-fit">
          <button
            type="button"
            onClick={() => setTab('active')}
            className={`px-3 py-1.5 rounded-lg caption-3 cursor-pointer ${
              tab === 'active' ? 'bg-[#fcfaf7] text-[#241b20] shadow-xs' : 'text-[#53424c]'
            }`}
          >
            Active service ({data.orders.filter((o) => !['completed', 'cancelled'].includes(o.status)).length})
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`px-3 py-1.5 rounded-lg caption-3 cursor-pointer ${
              tab === 'history' ? 'bg-[#fcfaf7] text-[#241b20] shadow-xs' : 'text-[#53424c]'
            }`}
          >
            Order history ({data.orders.filter((o) => ['completed', 'cancelled'].includes(o.status)).length})
          </button>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#6d5b65] absolute left-3 top-1/2 -translate-y-1/2" strokeWidth={1.75} />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search order #, table, guest..." className={`${inputClass} pl-9`} />
        </div>
      </div>

      {list.length === 0 ? (
        <EmptyState
          title={tab === 'active' ? 'No open orders right now' : 'No completed orders yet'}
          description={tab === 'active' ? 'Create a dine in or takeout order to send a live ticket to the kitchen display.' : 'Completed and settled orders will appear here automatically.'}
          actionLabel={tab === 'active' ? 'Create order' : undefined}
          onAction={tab === 'active' ? () => setCreateOpen(true) : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {list.map((ord) => (
            <article key={ord.id} className="rounded-xl border border-[#ddd3c3] bg-[#fcfaf7] overflow-hidden flex flex-col justify-between">
              <div className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="title-2 text-[#241b20] tabular-nums">
                      {ord.orderNumber} · {ord.tableNumber ? `Table ${ord.tableNumber}` : 'Takeout'}
                    </h2>
                    <p className="caption-5 text-[#6d5b65] mt-0.5">
                      {ord.guestName} · {ord.serverName} · {formatTimeAgo(ord.createdAt)}
                      {ord.priority !== 'standard' && ` · ${ord.priority.toUpperCase()} priority`}
                    </p>
                  </div>
                  <StatusLabel
                    tone={
                      ord.status === 'completed' || ord.status === 'served'
                        ? 'olive'
                        : ord.status === 'ready'
                        ? 'burnt'
                        : ord.status === 'cancelled'
                        ? 'danger'
                        : 'amber'
                    }
                    label={humanizeLabel(ord.status)}
                  />
                </div>

                <ul className="mt-4 divide-y divide-[#e8dfd1] border-y border-[#e8dfd1] body-6">
                  {ord.items.map((line) => (
                    <li key={line.id} className="py-2 flex items-start justify-between gap-3">
                      <span className="text-[#241b20]">
                        <span className="font-semibold tabular-nums">{line.quantity}×</span> {line.name}
                        {line.notes && <span className="block caption-5 text-[#8f4323]">{line.notes}</span>}
                      </span>
                      <span className="tabular-nums text-[#53424c]">{formatCurrency(line.unitPrice * line.quantity, sym)}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-3 space-y-1 caption-4 text-[#6d5b65]">
                  <div className="flex justify-between"><span>Subtotal</span><span className="tabular-nums">{formatCurrency(ord.subtotal, sym)}</span></div>
                  <div className="flex justify-between"><span>Tax ({ord.taxRate}%) · Service ({ord.serviceChargeRate}%)</span><span className="tabular-nums">{formatCurrency(ord.taxAmount + ord.serviceChargeAmount, sym)}</span></div>
                  <div className="flex justify-between body-4 text-[#241b20] pt-1"><span>Total</span><span className="tabular-nums">{formatCurrency(ord.total, sym)}</span></div>
                </div>
              </div>

              <div className="px-5 py-3 bg-[#f8f4ee] border-t border-[#e8dfd1] flex flex-wrap items-center justify-between gap-2">
                <div className="caption-5 text-[#6d5b65]">
                  {ord.paymentStatus === 'paid_simulated'
                    ? `Paid (${humanizeLabel(ord.paymentMethod ?? 'card_simulated')})`
                    : ord.inventoryDeducted
                    ? 'Inventory deducted'
                    : 'Pending deduction'}
                </div>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => setReceiptOrder(ord)} className="caption-3 text-[#45343e] hover:underline cursor-pointer">
                    Receipt
                  </button>
                  {tab === 'active' && ord.status === 'ready' && (
                    <PrimaryButton variant="secondary" onClick={() => updateOrderStatus(ord, 'served')}>Mark served</PrimaryButton>
                  )}
                  {tab === 'active' && (
                    <PrimaryButton variant="primary" onClick={() => { setPayOrder(ord); setPaymentMethod('card_simulated'); }}>
                      Settle (simulated)
                    </PrimaryButton>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Order Builder Modal */}
      <Modal
        open={createOpen}
        title="Create new order"
        subtitle="Firing sends a live ticket to the kitchen display and deducts stocked recipe ingredients."
        onClose={() => { setCreateOpen(false); onClearInitialTable(); }}
        maxWidth="max-w-3xl"
      >
        <form onSubmit={submitOrder} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className={labelClass}>Service type</label>
              <select value={orderType} onChange={(e) => setOrderType(e.target.value as 'dine_in' | 'takeout')} className={inputClass}>
                <option value="dine_in">Dine in</option>
                <option value="takeout">Takeout</option>
              </select>
            </div>
            {orderType === 'dine_in' ? (
              <div>
                <label className={labelClass}>Table</label>
                <select value={tableId} onChange={(e) => setTableId(e.target.value)} className={inputClass}>
                  <option value="">Select table</option>
                  {data.tables.map((t) => (
                    <option key={t.id} value={t.id}>{t.number} · {t.section} ({humanizeLabel(t.status)})</option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label className={labelClass}>Priority</label>
                <select value={priority} onChange={(e) => setPriority(e.target.value as TicketPriority)} className={inputClass}>
                  <option value="standard">Standard</option>
                  <option value="rush">Rush</option>
                  <option value="vip">VIP</option>
                </select>
              </div>
            )}
            <div>
              <label className={labelClass}>Guest name</label>
              <input value={guestName} onChange={(e) => setGuestName(e.target.value)} placeholder="Optional guest label" className={inputClass} />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7">
              <p className={labelClass}>Tap menu items to add</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-1">
                {availableMenu.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => addMenuItemToDraft(item.id)}
                    className="text-left p-3 rounded-lg border border-[#ddd3c3] bg-[#f8f4ee] hover:border-[#a4512d] hover:bg-[#fcfaf7] transition-colors cursor-pointer"
                  >
                    <div className="flex justify-between gap-2">
                      <span className="body-5 text-[#241b20] truncate">{item.name}</span>
                      <span className="caption-3 text-[#45343e] tabular-nums">{formatCurrency(item.price, sym)}</span>
                    </div>
                    <span className="caption-5 text-[#6d5b65]">{item.station}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 rounded-xl border border-[#ddd3c3] bg-[#f8f4ee] p-4 flex flex-col justify-between">
              <div>
                <p className="title-4 text-[#241b20] mb-3">Order ticket ({draftLines.reduce((s, l) => s + l.quantity, 0)} items)</p>
                {draftLines.length === 0 ? (
                  <p className="caption-2 text-[#6d5b65] py-6">No items selected yet.</p>
                ) : (
                  <div className="space-y-2.5 max-h-48 overflow-y-auto">
                    {draftLines.map((line) => {
                      const menu = menuById.get(line.menuItemId);
                      if (!menu) return null;
                      return (
                        <div key={line.menuItemId} className="bg-[#fcfaf7] border border-[#e8dfd1] rounded-lg p-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="caption-1 text-[#241b20] truncate">{menu.name}</span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button type="button" onClick={() => adjustQty(line.menuItemId, -1)} className="p-1 rounded hover:bg-[#ebe3d6] cursor-pointer" aria-label="Decrease quantity"><Minus className="w-3.5 h-3.5" /></button>
                              <span className="caption-3 tabular-nums w-4 text-center">{line.quantity}</span>
                              <button type="button" onClick={() => adjustQty(line.menuItemId, 1)} className="p-1 rounded hover:bg-[#ebe3d6] cursor-pointer" aria-label="Increase quantity"><Plus className="w-3.5 h-3.5" /></button>
                              <button type="button" onClick={() => adjustQty(line.menuItemId, -99)} className="p-1 text-[#8c2d2d] hover:bg-[#f9e6e6] rounded cursor-pointer" aria-label="Remove item"><Trash2 className="w-3.5 h-3.5" /></button>
                            </div>
                          </div>
                          <input
                            value={line.notes}
                            onChange={(e) => setDraftLines((prev) => prev.map((p) => p.menuItemId === line.menuItemId ? { ...p, notes: e.target.value } : p))}
                            placeholder="Kitchen note (allergies, cook temp)"
                            className="mt-1.5 w-full px-2 py-1 text-xs rounded border border-[#ddd3c3] bg-[#fcfaf7]"
                          />
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="mt-4 pt-3 border-t border-[#ddd3c3] space-y-1 caption-4 text-[#53424c]">
                <div className="flex justify-between"><span>Subtotal</span><span className="tabular-nums">{formatCurrency(draftTotals.subtotal, sym)}</span></div>
                <div className="flex justify-between"><span>Tax ({data.settings.taxRate}%)</span><span className="tabular-nums">{formatCurrency(draftTotals.tax, sym)}</span></div>
                <div className="flex justify-between"><span>Service charge ({data.settings.serviceChargeRate}%)</span><span className="tabular-nums">{formatCurrency(draftTotals.service, sym)}</span></div>
                <div className="flex justify-between body-4 text-[#241b20] pt-1"><span>Total</span><span className="tabular-nums">{formatCurrency(draftTotals.total, sym)}</span></div>
              </div>
            </div>
          </div>

          <div>
            <label className={labelClass}>Order notes</label>
            <input value={orderNotes} onChange={(e) => setOrderNotes(e.target.value)} placeholder="Course pacing or table notes" className={inputClass} />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-[#e8dfd1]">
            <PrimaryButton type="button" variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</PrimaryButton>
            <PrimaryButton type="submit" variant="accent" disabled={submitting || draftLines.length === 0}>
              {submitting ? 'Sending...' : 'Fire order to kitchen'}
            </PrimaryButton>
          </div>
        </form>
      </Modal>

      {/* Simulated Payment Modal */}
      <Modal
        open={payOrder !== null}
        title={`Settle ${payOrder?.orderNumber ?? ''}`}
        subtitle="Simulated local payment only. No real card or bank transaction is processed."
        onClose={() => setPayOrder(null)}
        maxWidth="max-w-md"
      >
        {payOrder && (
          <div className="space-y-4">
            <div className="rounded-xl bg-[#f8f4ee] border border-[#e8dfd1] p-4">
              <p className="caption-4 text-[#6d5b65]">Amount due</p>
              <p className="heading-3 text-[#241b20] tabular-nums mt-1">{formatCurrency(payOrder.total, sym)}</p>
              <p className="caption-5 text-[#6d5b65] mt-1">Includes tax and service charge</p>
            </div>
            <div>
              <label className={labelClass}>Simulated payment method</label>
              <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)} className={inputClass}>
                <option value="card_simulated">Card (simulated)</option>
                <option value="cash_simulated">Cash (simulated)</option>
                <option value="split_simulated">Split bill (simulated)</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-[#e8dfd1]">
              <PrimaryButton variant="secondary" onClick={() => setPayOrder(null)}>Cancel</PrimaryButton>
              <PrimaryButton variant="primary" onClick={settleSimulatedPayment}>Record simulated payment</PrimaryButton>
            </div>
          </div>
        )}
      </Modal>

      {/* Printable Receipt Modal */}
      <Modal open={receiptOrder !== null} title="Order receipt" onClose={() => setReceiptOrder(null)} maxWidth="max-w-md">
        {receiptOrder && (
          <div className="space-y-4 print-surface">
            <div className="text-center border-b border-[#e8dfd1] pb-4">
              <p className="title-1 text-[#241b20]">{data.settings.name}</p>
              <p className="caption-5 text-[#6d5b65]">{data.settings.address} · {data.settings.city}</p>
              <p className="caption-4 text-[#45343e] tabular-nums mt-2">
                {receiptOrder.orderNumber} · {receiptOrder.tableNumber ? `Table ${receiptOrder.tableNumber}` : 'Takeout'}
              </p>
            </div>
            <div className="space-y-2 body-6">
              {receiptOrder.items.map((l) => (
                <div key={l.id} className="flex justify-between">
                  <span>{l.quantity}× {l.name}</span>
                  <span className="tabular-nums">{formatCurrency(l.unitPrice * l.quantity, sym)}</span>
                </div>
              ))}
            </div>
            <div className="border-t border-[#e8dfd1] pt-3 space-y-1 caption-4 text-[#53424c]">
              <div className="flex justify-between"><span>Subtotal</span><span className="tabular-nums">{formatCurrency(receiptOrder.subtotal, sym)}</span></div>
              <div className="flex justify-between"><span>Tax ({receiptOrder.taxRate}%)</span><span className="tabular-nums">{formatCurrency(receiptOrder.taxAmount, sym)}</span></div>
              <div className="flex justify-between"><span>Service ({receiptOrder.serviceChargeRate}%)</span><span className="tabular-nums">{formatCurrency(receiptOrder.serviceChargeAmount, sym)}</span></div>
              <div className="flex justify-between body-1 text-[#241b20] pt-1"><span>Total</span><span className="tabular-nums">{formatCurrency(receiptOrder.total, sym)}</span></div>
            </div>
            <p className="caption-5 text-[#6d5b65] text-center pt-2">{data.settings.receiptFooter}</p>
            <div className="flex justify-end gap-2 pt-3 border-t border-[#e8dfd1] no-print">
              <PrimaryButton variant="secondary" onClick={() => window.print()}>
                <Printer className="w-4 h-4" strokeWidth={1.75} />
                Print
              </PrimaryButton>
              <PrimaryButton variant="primary" onClick={() => setReceiptOrder(null)}>Done</PrimaryButton>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
