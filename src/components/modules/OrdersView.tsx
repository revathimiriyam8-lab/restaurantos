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
