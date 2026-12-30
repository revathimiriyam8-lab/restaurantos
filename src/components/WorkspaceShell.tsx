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
