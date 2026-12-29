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
    fs.mkdirSync(BACKUPS_DIR, { recursive: true });
  }
}

function resolveStorePath(filename: StoreFilename): string {
  const resolved = path.resolve(DATA_DIR, filename);
  if (!resolved.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid store file path.');
  }
  return resolved;
}

export function readJson<T>(filename: StoreFilename, fallback: T): T {
  ensureDataDirectories();
  const filePath = resolveStorePath(filename);
  if (!fs.existsSync(filePath)) {
    return fallback;
  }
  try {
    const raw = fs.readFileSync(filePath, 'utf-8');
    if (!raw.trim()) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeJson<T>(filename: StoreFilename, data: T): void {
  ensureDataDirectories();
  const filePath = resolveStorePath(filename);
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
