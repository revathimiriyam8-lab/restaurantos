import fs from 'node:fs';
import path from 'node:path';
import type { BackupEntry } from '../src/types.ts';

export const DATA_DIR = path.resolve(process.cwd(), 'data');
export const BACKUPS_DIR = path.resolve(DATA_DIR, 'backups');

const ALLOWED_FILES = [
  'users.json',
  'settings.json',
  'menu_categories.json',
  'menu_items.json',
  'tables.json',
  'reservations.json',
  'orders.json',
  'kitchen_tickets.json',
  'ingredients.json',
  'recipes.json',
  'suppliers.json',
  'staff.json',
  'shifts.json',
  'expenses.json',
] as const;

export type StoreFilename = (typeof ALLOWED_FILES)[number];

export function ensureDataDirectories(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(BACKUPS_DIR)) {
