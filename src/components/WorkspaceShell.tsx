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
