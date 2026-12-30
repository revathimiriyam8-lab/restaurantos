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
