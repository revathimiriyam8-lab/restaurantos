import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Building2,
  CalendarClock,
  ChefHat,
  ClipboardList,
  DollarSign,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  Menu,
  Package,
  Settings,
  Truck,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import type { ModuleId, WorkspaceBootstrap } from '../types';
import { humanizeLabel } from '../lib/api';
import { DashboardView } from './modules/DashboardView';
import { MenuStudioView } from './modules/MenuStudioView';
import { ReservationsView, TablesView } from './modules/FloorViews';
import { OrdersView } from './modules/OrdersView';
import { KitchenView } from './modules/KitchenView';
import { InventoryView, RecipesView, SuppliersView } from './modules/SupplyViews';
import { ShiftsView, StaffView } from './modules/TeamViews';
import { ExpensesView, ProfileSettingsView, ReportsView } from './modules/FinanceSettingsViews';

const NAV_GROUPS: Array<{
  title: string;
  items: Array<{ id: ModuleId; label: string; icon: React.FC<{ className?: string; strokeWidth?: number }> }>;
}> = [
  {
    title: 'Service',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'orders', label: 'Orders', icon: ClipboardList },
      { id: 'kitchen', label: 'Kitchen Display', icon: ChefHat },
      { id: 'tables', label: 'Tables', icon: LayoutGrid },
      { id: 'reservations', label: 'Reservations', icon: CalendarClock },
    ],
  },
  {
    title: 'Culinary & Stock',
    items: [
      { id: 'menu', label: 'Menu Studio', icon: UtensilsCrossed },
      { id: 'recipes', label: 'Recipe Costing', icon: BookOpen },
      { id: 'inventory', label: 'Ingredients', icon: Package },
      { id: 'suppliers', label: 'Suppliers', icon: Truck },
    ],
  },
  {
    title: 'Operations',
    items: [
      { id: 'staff', label: 'Staff', icon: Users },
      { id: 'shifts', label: 'Shift Planner', icon: CalendarClock },
      { id: 'expenses', label: 'Expenses', icon: DollarSign },
      { id: 'reports', label: 'Reports', icon: BarChart3 },
    ],
  },
  {
    title: 'Workspace',
    items: [
      { id: 'profile', label: 'Profile', icon: Building2 },
      { id: 'settings', label: 'Settings', icon: Settings },
    ],
  },
];

export function WorkspaceShell({
  data,
  onUpdate,
  onLogout,
  notify,
}: {
  data: WorkspaceBootstrap;
  onUpdate: (patch: Partial<WorkspaceBootstrap>) => void;
  onLogout: () => void;
  notify: (type: 'success' | 'error', message: string) => void;
}) {
  const allowedModules = useMemo(() => {
    const perms = data.settings.permissions?.[data.user.role] ?? ['dashboard', 'profile'];
    return new Set<ModuleId>(perms as ModuleId[]);
  }, [data.settings.permissions, data.user.role]);

  const [active, setActive] = useState<ModuleId>(() =>
    data.user.role === 'kitchen' ? 'kitchen' : 'dashboard'
  );
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [pendingTableForOrder, setPendingTableForOrder] = useState<string | null>(null);

  const canManage = data.user.role === 'owner' || data.user.role === 'manager';

  const openTicketCount = data.kitchenTickets.filter((t) => t.status !== 'completed').length;
  const lowStockCount = data.ingredients.filter((i) => i.quantity <= i.reorderThreshold).length;

  function navigate(mod: ModuleId) {
    if (!allowedModules.has(mod)) return;
    setActive(mod);
    setSidebarOpen(false);
  }

  function startOrderForTable(tableId: string) {
    setPendingTableForOrder(tableId);
    navigate('orders');
  }

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#241b20] text-[#f8f4ee]">
      <div className="px-5 py-5 border-b border-[#3a2b34] flex items-center justify-between">
        <div>
          <p className="text-lg font-bold tracking-tight text-[#fcfaf7]">RestaurantOS</p>
          <p className="caption-5 text-[#c8bcc2] mt-0.5 truncate max-w-[170px]">{data.settings.name}</p>
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close sidebar"
          className="lg:hidden p-1.5 rounded-lg text-[#dfd6da] hover:bg-[#3a2b34]"
        >
          <X className="w-5 h-5" strokeWidth={1.75} />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Workspace modules">
        {NAV_GROUPS.map((group) => {
          const visible = group.items.filter((i) => allowedModules.has(i.id));
          if (visible.length === 0) return null;
          return (
            <div key={group.title}>
              <p className="px-3 caption-5 text-[#a5929d] mb-1.5">{group.title}</p>
              <div className="space-y-0.5">
                {visible.map(({ id, label, icon: Icon }) => {
                  const isActive = active === id;
                  const count = id === 'kitchen' ? openTicketCount : id === 'inventory' ? lowStockCount : 0;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => navigate(id)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-lg body-5 transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#45343e] text-[#fcfaf7]'
                          : 'text-[#d6ccd1] hover:bg-[#2f232a] hover:text-[#fcfaf7]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                        <span className="truncate">{label}</span>
                      </span>
                      {count > 0 && (
                        <span className={`caption-5 tabular-nums ${id === 'inventory' ? 'text-[#f2a684]' : 'text-[#c9d3a9]'}`}>
                          {count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      <div className="p-4 border-t border-[#3a2b34]">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="body-5 text-[#fcfaf7] truncate">{data.user.name}</p>
            <p className="caption-5 text-[#c8bcc2]">
              {humanizeLabel(data.user.role)}{data.user.isDemo ? ' · Demo' : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            title="Sign out"
            aria-label="Sign out"
            className="p-2 rounded-lg text-[#dfd6da] hover:bg-[#3a2b34] hover:text-[#fcfaf7] transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#f3ede3]">
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen no-print">
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="w-64 max-w-[82vw] h-full shadow-xl">{sidebarContent}</div>
          <div className="flex-1 bg-[#181216]/60" onClick={() => setSidebarOpen(false)} />
        </div>
      )}

      {/* Main area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-14 px-4 lg:px-8 border-b border-[#ddd3c3] bg-[#fcfaf7]/92 backdrop-blur-md flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-2 rounded-lg text-[#45343e] hover:bg-[#ebe3d6]"
            >
              <Menu className="w-5 h-5" strokeWidth={1.75} />
            </button>
            <p className="body-5 text-[#6d5b65] truncate">
              {data.settings.name} <span className="mx-1.5 text-[#a5929d]">/</span>
              <span className="text-[#241b20] font-semibold">{humanizeLabel(active)}</span>
            </p>
          </div>
          <p className="hidden sm:block caption-5 text-[#6d5b65] whitespace-nowrap">
            Local JSON workspace · Simulated records only
          </p>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {active === 'dashboard' && <DashboardView data={data} allowedModules={allowedModules} onNavigate={navigate} />}
          {active === 'menu' && <MenuStudioView data={data} canEdit={canManage} onUpdate={onUpdate} notify={notify} />}
          {active === 'tables' && <TablesView data={data} canEdit={canManage} onUpdate={onUpdate} onStartOrderForTable={startOrderForTable} notify={notify} />}
          {active === 'reservations' && <ReservationsView data={data} onUpdate={onUpdate} notify={notify} />}
          {active === 'orders' && (
            <OrdersView
              data={data}
              initialTableId={pendingTableForOrder}
              onClearInitialTable={() => setPendingTableForOrder(null)}
              onUpdate={onUpdate}
              notify={notify}
            />
          )}
          {active === 'kitchen' && <KitchenView data={data} onUpdate={onUpdate} notify={notify} />}
          {active === 'inventory' && <InventoryView data={data} canEdit={canManage || data.user.role === 'kitchen'} onUpdate={onUpdate} notify={notify} />}
          {active === 'recipes' && <RecipesView data={data} onUpdate={onUpdate} notify={notify} />}
          {active === 'suppliers' && <SuppliersView data={data} onUpdate={onUpdate} notify={notify} />}
          {active === 'staff' && <StaffView data={data} onUpdate={onUpdate} notify={notify} />}
          {active === 'shifts' && <ShiftsView data={data} onUpdate={onUpdate} notify={notify} />}
          {active === 'expenses' && <ExpensesView data={data} onUpdate={onUpdate} notify={notify} />}
          {active === 'reports' && <ReportsView data={data} notify={notify} />}
          {active === 'profile' && <ProfileSettingsView mode="profile" data={data} onUpdate={onUpdate} notify={notify} />}
          {active === 'settings' && <ProfileSettingsView mode="settings" data={data} onUpdate={onUpdate} notify={notify} />}
        </main>
      </div>
    </div>
  );
}
