import React from 'react';
import { ArrowRight } from 'lucide-react';
import type { ModuleId, WorkspaceBootstrap } from '../../types';
import { formatCurrency, formatTimeAgo, humanizeLabel } from '../../lib/api';
import { PrimaryButton, StatusLabel } from '../ui';

export function DashboardView({
  data,
  allowedModules,
  onNavigate,
}: {
  data: WorkspaceBootstrap;
  allowedModules: Set<ModuleId>;
  onNavigate: (module: ModuleId) => void;
}) {
  const sym = data.settings.currencySymbol;
  const paidOrders = data.orders.filter((o) => o.paymentStatus === 'paid_simulated');
  const openOrders = data.orders.filter((o) => !['completed', 'cancelled'].includes(o.status));
  const simulatedRevenue = paidOrders.reduce((sum, o) => sum + o.total, 0);
  const avgCheck = paidOrders.length ? simulatedRevenue / paidOrders.length : 0;

  const occupiedTables = data.tables.filter((t) => t.status === 'seated').length;
  const occupancyPct = data.tables.length ? Math.round((occupiedTables / data.tables.length) * 100) : 0;

  const upcomingReservations = data.reservations
    .filter((r) => r.status === 'confirmed' || r.status === 'seated')
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
    .slice(0, 5);

  const openTickets = data.kitchenTickets.filter((t) => t.status !== 'completed');
  const lowStock = data.ingredients.filter((i) => i.quantity <= i.reorderThreshold);

  // Build simple category revenue breakdown from orders
  const itemById = new Map(data.menuItems.map((m) => [m.id, m]));
  const catById = new Map(data.categories.map((c) => [c.id, c.name]));
  const revenueByCat = new Map<string, number>();
  for (const ord of data.orders) {
    if (ord.status === 'cancelled') continue;
    for (const line of ord.items) {
      const menu = itemById.get(line.menuItemId);
      const catName = menu ? catById.get(menu.categoryId) ?? 'Other' : 'Other';
      revenueByCat.set(catName, (revenueByCat.get(catName) ?? 0) + line.unitPrice * line.quantity);
    }
  }
  const catRows = Array.from(revenueByCat.entries()).sort((a, b) => b[1] - a[1]);
  const maxCatVal = Math.max(1, ...catRows.map(([, v]) => v));

  // Build simple simulated order distribution across service hours
  const hourBuckets = [
    { label: '16:00', value: 1 },
    { label: '17:00', value: 2 },
    { label: '18:00', value: Math.max(2, paidOrders.length) },
    { label: '19:00', value: Math.max(3, openOrders.length + 1) },
    { label: '20:00', value: Math.max(2, upcomingReservations.length) },
    { label: '21:00', value: 2 },
  ];
  const maxBucket = Math.max(1, ...hourBuckets.map((b) => b.value));

  return (
    <div className="space-y-8">
