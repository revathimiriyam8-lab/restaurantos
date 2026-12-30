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
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="caption-2 text-[#6d5b65]">{data.settings.name} · Evening operations overview</p>
          <h1 className="heading-3 text-[#241b20] mt-1">Service dashboard</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {allowedModules.has('orders') && (
            <PrimaryButton variant="accent" onClick={() => onNavigate('orders')}>
              New order
            </PrimaryButton>
          )}
          {allowedModules.has('kitchen') && (
            <PrimaryButton variant="secondary" onClick={() => onNavigate('kitchen')}>
              Open kitchen display
            </PrimaryButton>
          )}
        </div>
      </div>

      {/* Primary KPI row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[#ddd3c3] bg-[#fcfaf7] p-5">
          <p className="caption-4 text-[#6d5b65]">Simulated settled sales</p>
          <p className="heading-4 text-[#241b20] tabular-nums mt-2">{formatCurrency(simulatedRevenue, sym)}</p>
          <p className="caption-5 text-[#4a5038] mt-1">
            {paidOrders.length} settled · Avg check {formatCurrency(avgCheck, sym)}
          </p>
        </div>

        <div className="rounded-xl border border-[#ddd3c3] bg-[#fcfaf7] p-5">
          <p className="caption-4 text-[#6d5b65]">Active orders</p>
          <p className="heading-4 text-[#241b20] tabular-nums mt-2">{openOrders.length}</p>
          <p className="caption-5 text-[#8f4323] mt-1">
            {openTickets.length} active kitchen ticket{openTickets.length === 1 ? '' : 's'}
          </p>
        </div>

        <div className="rounded-xl border border-[#ddd3c3] bg-[#fcfaf7] p-5">
          <p className="caption-4 text-[#6d5b65]">Table occupancy</p>
          <p className="heading-4 text-[#241b20] tabular-nums mt-2">{occupancyPct}%</p>
          <p className="caption-5 text-[#6d5b65] mt-1">
            {occupiedTables} seated of {data.tables.length} tables
          </p>
        </div>

        <div className="rounded-xl border border-[#ddd3c3] bg-[#fcfaf7] p-5">
          <p className="caption-4 text-[#6d5b65]">Low stock alerts</p>
          <p className="heading-4 text-[#241b20] tabular-nums mt-2">{lowStock.length}</p>
          <p className={`caption-5 mt-1 ${lowStock.length > 0 ? 'text-[#8c2d2d]' : 'text-[#4a5038]'}`}>
            {lowStock.length > 0 ? 'Ingredients at or below threshold' : 'All inventory above threshold'}
          </p>
        </div>
      </div>

      {/* Charts / Breakdown Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 rounded-xl border border-[#ddd3c3] bg-[#fcfaf7] p-6">
          <div className="flex items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="title-2 text-[#241b20]">Sales mix by menu category</h2>
              <p className="caption-5 text-[#6d5b65]">Calculated directly from saved non cancelled orders</p>
            </div>
            {allowedModules.has('reports') && (
              <button
                type="button"
                onClick={() => onNavigate('reports')}
                className="caption-3 text-[#8f4323] hover:text-[#45343e] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                Full report <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            )}
          </div>
          <div className="space-y-4">
            {catRows.map(([cat, value]) => {
              const pct = Math.max(4, Math.round((value / maxCatVal) * 100));
              return (
                <div key={cat}>
                  <div className="flex items-center justify-between caption-2 mb-1.5">
                    <span className="text-[#241b20] font-medium">{cat}</span>
                    <span className="text-[#53424c] tabular-nums">{formatCurrency(value, sym)}</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-[#ebe3d6] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#45343e] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-5 rounded-xl border border-[#ddd3c3] bg-[#fcfaf7] p-6 flex flex-col">
          <h2 className="title-2 text-[#241b20]">Service pacing by hour</h2>
          <p className="caption-5 text-[#6d5b65]">Covers and active ticket rhythm (simulated)</p>
          <div className="flex-1 flex items-end gap-3 mt-8 min-h-[176px]">
            {hourBuckets.map((b) => {
              const hPct = Math.max(14, Math.round((b.value / maxBucket) * 100));
              return (
                <div key={b.label} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                  <span className="caption-5 text-[#53424c] tabular-nums">{b.value}</span>
                  <div
                    className="w-full rounded-t-md bg-[#c46b43] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                    style={{ height: `${hPct}%` }}
                  />
                  <span className="caption-5 text-[#6d5b65] tabular-nums">{b.label}</span>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Live Lists */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 rounded-xl border border-[#ddd3c3] bg-[#fcfaf7] overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-[#e8dfd1]">
            <h2 className="title-2 text-[#241b20]">Recent order activity</h2>
            {allowedModules.has('orders') && (
              <button
                type="button"
                onClick={() => onNavigate('orders')}
                className="caption-3 text-[#45343e] hover:text-[#a4512d] cursor-pointer"
              >
                Manage orders →
              </button>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#e8dfd1] bg-[#f8f4ee] caption-4 text-[#6d5b65]">
                  <th className="py-2.5 px-4 font-medium">Order</th>
                  <th className="py-2.5 px-4 font-medium">Table / Guest</th>
                  <th className="py-2.5 px-4 font-medium">Status</th>
                  <th className="py-2.5 px-4 font-medium text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e8dfd1] body-6">
                {data.orders.slice(0, 6).map((ord) => (
                  <tr key={ord.id} className="hover:bg-[#f8f4ee] transition-colors">
                    <td className="py-3 px-4 tabular-nums font-medium text-[#241b20]">
                      {ord.orderNumber}
                      <span className="block caption-5 text-[#6d5b65] font-normal">{formatTimeAgo(ord.createdAt)}</span>
                    </td>
                    <td className="py-3 px-4 text-[#53424c]">
                      {ord.tableNumber ? `Table ${ord.tableNumber}` : 'Takeout'} · {ord.guestName}
                    </td>
                    <td className="py-3 px-4">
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
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums text-[#241b20] font-medium">
                      {formatCurrency(ord.total, sym)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <div className="lg:col-span-5 space-y-6">
          <section className="rounded-xl border border-[#ddd3c3] bg-[#fcfaf7] overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#e8dfd1]">
              <h2 className="title-2 text-[#241b20]">Upcoming reservations</h2>
              {allowedModules.has('reservations') && (
                <button
                  type="button"
                  onClick={() => onNavigate('reservations')}
                  className="caption-3 text-[#45343e] hover:text-[#a4512d] cursor-pointer"
                >
                  View all →
                </button>
              )}
            </div>
            <div className="divide-y divide-[#e8dfd1]">
              {upcomingReservations.map((res) => {
                const tbl = data.tables.find((t) => t.id === res.tableId);
                return (
                  <div key={res.id} className="px-5 py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="body-5 text-[#241b20]">{res.guestName}</p>
                      <p className="caption-5 text-[#6d5b65]">
                        {res.date} · {res.time} · Party of {res.partySize}
                      </p>
                    </div>
                    <span className="caption-3 text-[#45343e] tabular-nums whitespace-nowrap">
                      {tbl ? `Table ${tbl.number}` : 'Unassigned'}
                    </span>
                  </div>
                );
              })}
              {upcomingReservations.length === 0 && (
                <p className="px-5 py-6 body-6 text-[#6d5b65]">No upcoming reservations scheduled.</p>
              )}
            </div>
          </section>

          <section className="rounded-xl border border-[#ddd3c3] bg-[#fcfaf7] overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#e8dfd1]">
              <h2 className="title-2 text-[#241b20]">Inventory alerts</h2>
              {allowedModules.has('inventory') && (
                <button
                  type="button"
                  onClick={() => onNavigate('inventory')}
                  className="caption-3 text-[#8f4323] hover:text-[#45343e] cursor-pointer"
                >
                  Restock →
                </button>
              )}
            </div>
            <div className="divide-y divide-[#e8dfd1]">
              {lowStock.slice(0, 4).map((ing) => (
                <div key={ing.id} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="body-5 text-[#241b20]">{ing.name}</p>
                    <p className="caption-5 text-[#6d5b65]">Reorder threshold {ing.reorderThreshold} {ing.unit}</p>
                  </div>
                  <StatusLabel tone="danger" label={`${ing.quantity} ${ing.unit}`} />
                </div>
              ))}
              {lowStock.length === 0 && (
                <p className="px-5 py-6 body-6 text-[#4a5038]">Every ingredient is stocked above reorder level.</p>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
