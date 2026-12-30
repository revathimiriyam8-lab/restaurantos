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
