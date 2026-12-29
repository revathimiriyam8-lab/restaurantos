import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import {
  createBackupSnapshot,
  ensureDataDirectories,
  listBackups,
  readBackupFile,
  readJson,
  writeJson,
} from './server/jsonStore.ts';
import { getDefaultPermissions, hashPassword, seedAllDataIfMissing, verifyPassword } from './server/seedData.ts';
import type {
  ExpenseRecord,
  Ingredient,
  KitchenTicket,
  MenuCategory,
  MenuItem,
  OrderItem,
  OrderRecord,
  OrderStatus,
  PaymentMethod,
  Recipe,
  Reservation,
  RestaurantSettings,
  RestaurantTable,
  ShiftRecord,
  StaffMember,
  Supplier,
  SupplierPurchaseOrder,
  TicketStatus,
  UserPublic,
  UserRecord,
  UserRole,
  WorkspaceBootstrap,
} from './src/types.ts';

dotenv.config();
ensureDataDirectories();
seedAllDataIfMissing();

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '2mb' }));

interface SessionRecord {
  token: string;
  user: UserPublic;
  createdAt: number;
}

const sessions = new Map<string, SessionRecord>();
const SESSION_TTL_MS = 1000 * 60 * 60 * 12;

interface AuthedRequest extends Request {
  sessionUser?: UserPublic;
  sessionToken?: string;
}

function makeId(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(4).toString('hex')}`;
}

function sanitizeUrl(url: string | undefined): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.toString();
  } catch {
    return undefined;
  }
  return undefined;
}

function safeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}
