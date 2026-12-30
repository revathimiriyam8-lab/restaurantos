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
