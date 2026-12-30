import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  ExpenseRecord,
  Ingredient,
  KitchenTicket,
  MenuCategory,
  MenuItem,
  OrderRecord,
  Recipe,
  Reservation,
  RestaurantSettings,
  RestaurantTable,
  ShiftRecord,
  StaffMember,
  Supplier,
  UserRole,
} from '../src/types.ts';
import { DATA_DIR, readJson, writeJson, type StoreFilename } from './jsonStore.ts';

function daysOffset(offset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toISOString().slice(0, 10);
}

function isoMinutesAgo(minutes: number): string {
  return new Date(Date.now() - minutes * 60_000).toISOString();
}

export function getDefaultPermissions(): Record<UserRole, string[]> {
  return {
    owner: [
      'dashboard', 'orders', 'kitchen', 'tables', 'reservations',
      'menu', 'recipes', 'inventory', 'suppliers', 'staff',
      'shifts', 'expenses', 'reports', 'profile', 'settings',
    ],
    manager: [
      'dashboard', 'orders', 'kitchen', 'tables', 'reservations',
      'menu', 'recipes', 'inventory', 'suppliers', 'staff',
      'shifts', 'expenses', 'reports', 'profile',
    ],
    kitchen: ['dashboard', 'kitchen', 'orders', 'inventory', 'recipes', 'menu', 'profile'],
    service: ['dashboard', 'orders', 'tables', 'reservations', 'menu', 'kitchen', 'profile'],
  };
}

function seedIfMissing<T>(filename: StoreFilename, data: T): void {
  const fullPath = path.resolve(DATA_DIR, filename);
  if (!fs.existsSync(fullPath)) {
    writeJson(filename, data);
  } else {
    const existing = readJson<T | null>(filename, null);
    if (existing === null) {
      writeJson(filename, data);
    }
  }
}

export function seedAllDataIfMissing(): void {
  const today = daysOffset(0);
  const tomorrow = daysOffset(1);
  const yesterday = daysOffset(-1);

  const settings: RestaurantSettings = {
    id: 'rest-001',
    name: 'Alder & Fig Kitchen',
    tagline: 'Seasonal wood fired dining and natural wine bar',
    cuisine: 'Contemporary Seasonal Bistro',
    address: '418 Hawthorne Lane',
    city: 'Portland, OR 97214',
    phone: '(503) 555-0194',
    email: 'hello@alderandfig.example',
    website: 'https://alderandfig.example',
    timezone: 'America/Los_Angeles',
    currency: 'USD',
    currencySymbol: '$',
    taxRate: 8.5,
    serviceChargeRate: 5.0,
    targetFoodCostPct: 29.0,
    receiptFooter: 'Simulated local record only. No real payment was processed.',
    serviceModes: {
      dineIn: true,
      takeout: true,
      privateDining: true,
    },
    businessHours: [
      { day: 'Monday', open: '16:00', close: '22:00', closed: true },
      { day: 'Tuesday', open: '16:00', close: '22:00', closed: false },
      { day: 'Wednesday', open: '16:00', close: '22:00', closed: false },
      { day: 'Thursday', open: '16:00', close: '22:30', closed: false },
      { day: 'Friday', open: '12:00', close: '23:00', closed: false },
      { day: 'Saturday', open: '11:00', close: '23:00', closed: false },
      { day: 'Sunday', open: '11:00', close: '21:00', closed: false },
    ],
    permissions: getDefaultPermissions(),
    updatedAt: new Date().toISOString(),
  };

  const categories: MenuCategory[] = [
    { id: 'cat-starters', name: 'Small Plates', description: 'Shareable starters from the cold line and hearth', sortOrder: 1, active: true },
    { id: 'cat-mains', name: 'Wood Fired Mains', description: 'Seasonal entrees finished over white oak', sortOrder: 2, active: true },
    { id: 'cat-pasta', name: 'Handmade Pasta', description: 'Fresh extruded and rolled daily in house', sortOrder: 3, active: true },
    { id: 'cat-desserts', name: 'Desserts', description: 'House pastries, tarts, and warm plates', sortOrder: 4, active: true },
    { id: 'cat-drinks', name: 'Cellar & Bar', description: 'Zero proof infusions, cocktails, and pours', sortOrder: 5, active: true },
  ];

  const menuItems: MenuItem[] = [
    { id: 'item-burrata', categoryId: 'cat-starters', name: 'Charred Fig & Burrata', description: 'Mission figs, whipped Pugliese burrata, pistachio dukkah, aged saba.', price: 16.5, station: 'Cold Station', prepMinutes: 8, dietaryTags: ['Vegetarian', 'Gluten Free'], available: true, accentTone: 'aubergine', createdAt: isoMinutesAgo(6000) },
    { id: 'item-leeks', categoryId: 'cat-starters', name: 'Ember Roasted Leeks', description: 'Tonnato emulsion, crispy capers, lemon zest, toasted sourdough crumb.', price: 14.0, station: 'Hot Line', prepMinutes: 10, dietaryTags: ['Pescatarian'], available: true, accentTone: 'olive', createdAt: isoMinutesAgo(5900) },
