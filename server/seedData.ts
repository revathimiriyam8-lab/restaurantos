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
