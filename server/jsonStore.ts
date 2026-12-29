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
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, filePath);
}

export function createBackupSnapshot(): { entry: BackupEntry; payload: Record<string, unknown> } {
  ensureDataDirectories();
  const payload: Record<string, unknown> = {
    exportedAt: new Date().toISOString(),
    application: 'RestaurantOS',
  };
  for (const filename of ALLOWED_FILES) {
    if (filename === 'users.json') continue;
    payload[filename.replace('.json', '')] = readJson(filename, null);
  }
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupName = `restaurantos-backup-${stamp}.json`;
  const backupPath = path.resolve(BACKUPS_DIR, backupName);
  if (!backupPath.startsWith(BACKUPS_DIR + path.sep)) {
    throw new Error('Invalid backup path.');
  }
  const serialized = JSON.stringify(payload, null, 2);
  fs.writeFileSync(backupPath, serialized, 'utf-8');
  const stats = fs.statSync(backupPath);
  return {
    entry: {
      filename: backupName,
      createdAt: new Date().toISOString(),
      sizeBytes: stats.size,
    },
    payload,
  };
}

export function listBackups(): BackupEntry[] {
  ensureDataDirectories();
  const files = fs
    .readdirSync(BACKUPS_DIR)
    .filter((f) => f.endsWith('.json') && /^restaurantos-backup-[A-Za-z0-9-]+\.json$/.test(f))
    .sort()
    .reverse();

  return files.slice(0, 20).map((filename) => {
    const filePath = path.resolve(BACKUPS_DIR, filename);
    const stats = fs.statSync(filePath);
    return {
      filename,
      createdAt: stats.mtime.toISOString(),
      sizeBytes: stats.size,
    };
  });
}

export function readBackupFile(filename: string): string | null {
  if (!/^restaurantos-backup-[A-Za-z0-9-]+\.json$/.test(filename)) {
    return null;
  }
  const filePath = path.resolve(BACKUPS_DIR, filename);
  if (!filePath.startsWith(BACKUPS_DIR + path.sep) || !fs.existsSync(filePath)) {
    return null;
  }
  return fs.readFileSync(filePath, 'utf-8');
}
