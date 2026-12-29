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

function createSession(user: UserPublic): string {
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, { token, user, createdAt: Date.now() });
  return token;
}

function toPublicUser(u: UserRecord): UserPublic {
  const { passwordHash: _h, passwordSalt: _s, ...pub } = u;
  return pub;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    res.status(401).json({ error: 'Please sign in to access RestaurantOS.' });
    return;
  }
  const session = sessions.get(token);
  if (!session || Date.now() - session.createdAt > SESSION_TTL_MS) {
    if (session) sessions.delete(token);
    res.status(401).json({ error: 'Your session expired. Please sign in again.' });
    return;
  }
  req.sessionUser = session.user;
  req.sessionToken = token;
  next();
}

function requireRoles(roles: UserRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.sessionUser || !roles.includes(req.sessionUser.role)) {
      res.status(403).json({ error: 'Your role does not have permission for this action.' });
      return;
    }
    next();
  };
}

function recalcOrderTotals(items: OrderItem[], settings: RestaurantSettings) {
  const subtotal = Number(items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0).toFixed(2));
  const taxAmount = Number((subtotal * (settings.taxRate / 100)).toFixed(2));
  const serviceChargeAmount = Number((subtotal * (settings.serviceChargeRate / 100)).toFixed(2));
  const total = Number((subtotal + taxAmount + serviceChargeAmount).toFixed(2));
  return { subtotal, taxAmount, serviceChargeAmount, total };
}

function deductInventoryForOrder(order: OrderRecord): { deducted: boolean; lowStockCount: number } {
  if (order.inventoryDeducted) {
    const existingIngredients = readJson<Ingredient[]>('ingredients.json', []);
    return {
      deducted: false,
      lowStockCount: existingIngredients.filter((i) => i.quantity <= i.reorderThreshold).length,
    };
  }
  const recipes = readJson<Recipe[]>('recipes.json', []);
  const ingredients = readJson<Ingredient[]>('ingredients.json', []);
  const recipeByMenuId = new Map<string, Recipe>();
  for (const r of recipes) recipeByMenuId.set(r.menuItemId, r);

  let changed = false;
  for (const item of order.items) {
    const recipe = recipeByMenuId.get(item.menuItemId);
    if (!recipe) continue;
    for (const line of recipe.lines) {
      const ing = ingredients.find((x) => x.id === line.ingredientId);
      if (!ing) continue;
      const usage = (line.quantity / Math.max(1, recipe.yieldServings)) * item.quantity;
      ing.quantity = Math.max(0, Number((ing.quantity - usage).toFixed(3)));
      ing.lastUpdated = new Date().toISOString();
      changed = true;
    }
  }
  if (changed) {
    writeJson('ingredients.json', ingredients);
  }
  return {
    deducted: true,
    lowStockCount: ingredients.filter((i) => i.quantity <= i.reorderThreshold).length,
  };
}

function buildBootstrap(user: UserPublic): WorkspaceBootstrap {
  return {
    user,
    settings: readJson<RestaurantSettings>('settings.json', {
      id: 'rest-001',
      name: 'Alder & Fig Kitchen',
      tagline: 'Seasonal wood fired dining',
      cuisine: 'Contemporary Seasonal Bistro',
      address: '',
      city: '',
      phone: '',
      email: '',
      website: '',
      timezone: 'UTC',
      currency: 'USD',
      currencySymbol: '$',
      taxRate: 8.5,
      serviceChargeRate: 5,
      targetFoodCostPct: 29,
      receiptFooter: 'Simulated local record only.',
      serviceModes: { dineIn: true, takeout: true, privateDining: true },
      businessHours: [],
      permissions: getDefaultPermissions(),
      updatedAt: new Date().toISOString(),
    }),
    categories: readJson<MenuCategory[]>('menu_categories.json', []),
    menuItems: readJson<MenuItem[]>('menu_items.json', []),
    tables: readJson<RestaurantTable[]>('tables.json', []),
    reservations: readJson<Reservation[]>('reservations.json', []),
    orders: readJson<OrderRecord[]>('orders.json', []),
    kitchenTickets: readJson<KitchenTicket[]>('kitchen_tickets.json', []),
    ingredients: readJson<Ingredient[]>('ingredients.json', []),
    recipes: readJson<Recipe[]>('recipes.json', []),
    suppliers: readJson<Supplier[]>('suppliers.json', []),
    staff: readJson<StaffMember[]>('staff.json', []),
    shifts: readJson<ShiftRecord[]>('shifts.json', []),
    expenses: readJson<ExpenseRecord[]>('expenses.json', []),
    backups: listBackups(),
  };
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, application: 'RestaurantOS' });
});

// Public demo summary (safe read-only metadata for landing page preview)
app.get('/api/public/preview', (_req, res) => {
  const settings = readJson<RestaurantSettings>('settings.json', {
    name: 'Alder & Fig Kitchen',
    currencySymbol: '$',
  } as RestaurantSettings);
  const orders = readJson<OrderRecord[]>('orders.json', []);
  const tables = readJson<RestaurantTable[]>('tables.json', []);
  const reservations = readJson<Reservation[]>('reservations.json', []);
  const tickets = readJson<KitchenTicket[]>('kitchen_tickets.json', []);
  const ingredients = readJson<Ingredient[]>('ingredients.json', []);

  const paidRevenue = orders
    .filter((o) => o.paymentStatus === 'paid_simulated')
    .reduce((sum, o) => sum + o.total, 0);
  const occupiedCount = tables.filter((t) => t.status === 'seated').length;

  res.json({
    restaurantName: settings.name,
    currencySymbol: settings.currencySymbol,
    simulatedRevenue: Number(paidRevenue.toFixed(2)),
    activeOrders: orders.filter((o) => !['completed', 'cancelled'].includes(o.status)).length,
    tablesOccupied: occupiedCount,
    totalTables: tables.length,
    upcomingReservations: reservations.filter((r) => r.status === 'confirmed').length,
    openTickets: tickets.filter((t) => t.status !== 'completed').length,
    lowStockAlerts: ingredients.filter((i) => i.quantity <= i.reorderThreshold).length,
  });
});

// Auth routes
app.post('/api/auth/register', (req, res) => {
  const name = String(req.body?.name ?? '').trim();
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const password = String(req.body?.password ?? '');
  const requestedRole = String(req.body?.role ?? 'owner') as UserRole;
  const phone = String(req.body?.phone ?? '').trim();

  if (name.length < 2) {
    res.status(400).json({ error: 'Please enter your full name.' });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  if (password.length < 6) {
    res.status(400).json({ error: 'Password must be at least 6 characters.' });
    return;
  }
  const allowedRoles: UserRole[] = ['owner', 'manager', 'kitchen', 'service'];
  const users = readJson<UserRecord[]>('users.json', []);
  if (users.some((u) => u.email === email)) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }
  const role: UserRole = allowedRoles.includes(requestedRole) ? requestedRole : 'service';
  const { hash, salt } = hashPassword(password);
  const newUser: UserRecord = {
    id: makeId('usr'),
    name,
    email,
    phone,
    role,
    passwordHash: hash,
    passwordSalt: salt,
    createdAt: new Date().toISOString(),
  };
  users.push(newUser);
  writeJson('users.json', users);

  const pub = toPublicUser(newUser);
  const token = createSession(pub);
  res.status(201).json({ token, user: pub });
});

app.post('/api/auth/login', (req, res) => {
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const password = String(req.body?.password ?? '');

  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }
  const users = readJson<UserRecord[]>('users.json', []);
  const match = users.find((u) => u.email === email);
  if (!match || !verifyPassword(password, match.passwordHash, match.passwordSalt)) {
    res.status(401).json({ error: 'Invalid email or password. Try registering or using a demo role.' });
    return;
  }
  const pub = toPublicUser(match);
  const token = createSession(pub);
  res.json({ token, user: pub });
});

// Local simulated role access (no hardcoded passwords stored anywhere)
app.post('/api/auth/demo', (req, res) => {
  if (process.env.DISABLE_DEMO_MODE === 'true') {
    res.status(403).json({ error: 'Demo mode is disabled in this environment.' });
    return;
  }
  const role = String(req.body?.role ?? 'owner') as UserRole;
  const demoProfiles: Record<UserRole, UserPublic> = {
    owner: { id: 'demo-owner', name: 'Clara Hendrick', email: 'clara@alderandfig.example', phone: '(503) 555-0301', role: 'owner', createdAt: new Date().toISOString(), isDemo: true },
    manager: { id: 'demo-manager', name: 'Julian Osei', email: 'julian@alderandfig.example', phone: '(503) 555-0308', role: 'manager', createdAt: new Date().toISOString(), isDemo: true },
    kitchen: { id: 'demo-kitchen', name: 'Marta Kowalczyk', email: 'marta@alderandfig.example', phone: '(503) 555-0314', role: 'kitchen', createdAt: new Date().toISOString(), isDemo: true },
    service: { id: 'demo-service', name: 'Elena Morris', email: 'elena@alderandfig.example', phone: '(503) 555-0335', role: 'service', createdAt: new Date().toISOString(), isDemo: true },
  };
  const selected = demoProfiles[role] ?? demoProfiles.owner;
  const token = createSession(selected);
  res.json({ token, user: selected });
});

app.post('/api/auth/logout', requireAuth, (req: AuthedRequest, res) => {
  if (req.sessionToken) sessions.delete(req.sessionToken);
  res.json({ ok: true });
});

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
  res.json({ user: req.sessionUser });
});

app.patch('/api/auth/profile', requireAuth, (req: AuthedRequest, res) => {
  const user = req.sessionUser!;
  const name = String(req.body?.name ?? user.name).trim();
  const phone = String(req.body?.phone ?? user.phone).trim();
  if (name.length < 2) {
    res.status(400).json({ error: 'Name must be at least 2 characters.' });
    return;
  }
  const updated: UserPublic = { ...user, name, phone };
  if (!user.isDemo) {
    const users = readJson<UserRecord[]>('users.json', []);
    const idx = users.findIndex((u) => u.id === user.id);
    if (idx !== -1) {
      users[idx] = { ...users[idx], name, phone };
      writeJson('users.json', users);
    }
  }
  if (req.sessionToken) {
    sessions.set(req.sessionToken, { token: req.sessionToken, user: updated, createdAt: Date.now() });
  }
  res.json({ user: updated });
});

// Workspace bootstrap
app.get('/api/workspace', requireAuth, (req: AuthedRequest, res) => {
  res.json(buildBootstrap(req.sessionUser!));
});

// Settings & Restaurant Profile
app.put('/api/settings', requireAuth, requireRoles(['owner', 'manager']), (req: AuthedRequest, res) => {
  const current = readJson<RestaurantSettings>('settings.json', {} as RestaurantSettings);
  const body = req.body ?? {};
  const isOwner = req.sessionUser?.role === 'owner';

  const taxRate = Number(body.taxRate ?? current.taxRate);
  const serviceChargeRate = Number(body.serviceChargeRate ?? current.serviceChargeRate);
  const targetFoodCostPct = Number(body.targetFoodCostPct ?? current.targetFoodCostPct);
  if (Number.isNaN(taxRate) || taxRate < 0 || taxRate > 35) {
    res.status(400).json({ error: 'Tax rate must be between 0 and 35%.' });
    return;
  }
  if (Number.isNaN(serviceChargeRate) || serviceChargeRate < 0 || serviceChargeRate > 35) {
    res.status(400).json({ error: 'Service charge must be between 0 and 35%.' });
    return;
  }

  const updated: RestaurantSettings = {
    ...current,
    name: String(body.name ?? current.name).trim() || current.name,
    tagline: String(body.tagline ?? current.tagline).trim(),
    cuisine: String(body.cuisine ?? current.cuisine).trim(),
    address: String(body.address ?? current.address).trim(),
    city: String(body.city ?? current.city).trim(),
    phone: String(body.phone ?? current.phone).trim(),
    email: String(body.email ?? current.email).trim(),
    website: sanitizeUrl(body.website) ?? '',
    timezone: String(body.timezone ?? current.timezone).trim() || current.timezone,
    currency: String(body.currency ?? current.currency).trim() || current.currency,
    currencySymbol: String(body.currencySymbol ?? current.currencySymbol).trim().slice(0, 3) || '$',
    taxRate,
    serviceChargeRate,
    targetFoodCostPct: Number.isNaN(targetFoodCostPct) ? current.targetFoodCostPct : Math.max(5, Math.min(80, targetFoodCostPct)),
    receiptFooter: String(body.receiptFooter ?? current.receiptFooter).trim(),
    serviceModes: body.serviceModes ? {
      dineIn: Boolean(body.serviceModes.dineIn),
      takeout: Boolean(body.serviceModes.takeout),
      privateDining: Boolean(body.serviceModes.privateDining),
    } : current.serviceModes,
    businessHours: Array.isArray(body.businessHours) ? body.businessHours : current.businessHours,
    permissions: isOwner && body.permissions ? body.permissions : current.permissions,
    updatedAt: new Date().toISOString(),
  };
  writeJson('settings.json', updated);
  res.json(updated);
});

// Categories
app.post('/api/categories', requireAuth, requireRoles(['owner', 'manager']), (req, res) => {
  const name = String(req.body?.name ?? '').trim();
  if (!name) { res.status(400).json({ error: 'Category name is required.' }); return; }
  const categories = readJson<MenuCategory[]>('menu_categories.json', []);
  const item: MenuCategory = {
    id: makeId('cat'),
    name,
    description: String(req.body?.description ?? '').trim(),
    sortOrder: categories.length + 1,
    active: true,
  };
  categories.push(item);
  writeJson('menu_categories.json', categories);
  res.status(201).json(item);
});

app.put('/api/categories/:id', requireAuth, requireRoles(['owner', 'manager']), (req, res) => {
  const categories = readJson<MenuCategory[]>('menu_categories.json', []);
  const idx = categories.findIndex((c) => c.id === req.params.id);
  if (idx === -1) { res.status(404).json({ error: 'Category not found.' }); return; }
  categories[idx] = {
    ...categories[idx],
    name: String(req.body?.name ?? categories[idx].name).trim(),
    description: String(req.body?.description ?? categories[idx].description).trim(),
    active: req.body?.active !== undefined ? Boolean(req.body.active) : categories[idx].active,
  };
  writeJson('menu_categories.json', categories);
  res.json(categories[idx]);
});

app.delete('/api/categories/:id', requireAuth, requireRoles(['owner', 'manager']), (req, res) => {
  const items = readJson<MenuItem[]>('menu_items.json', []);
  if (items.some((i) => i.categoryId === req.params.id)) {
    res.status(400).json({ error: 'Move or delete menu items in this category first.' });
    return;
  }
  const categories = readJson<MenuCategory[]>('menu_categories.json', []).filter((c) => c.id !== req.params.id);
  writeJson('menu_categories.json', categories);
  res.json({ ok: true });
});

// Menu items
app.post('/api/menu', requireAuth, requireRoles(['owner', 'manager']), (req, res) => {
  const name = String(req.body?.name ?? '').trim();
  const price = Number(req.body?.price ?? 0);
  const categoryId = String(req.body?.categoryId ?? '').trim();
  if (!name || !categoryId || Number.isNaN(price) || price < 0) {
    res.status(400).json({ error: 'Menu item name, category, and valid price are required.' });
    return;
  }
  const items = readJson<MenuItem[]>('menu_items.json', []);
  const created: MenuItem = {
    id: makeId('item'),
    categoryId,
    name,
    description: String(req.body?.description ?? '').trim(),
    price: Number(price.toFixed(2)),
    station: (req.body?.station ?? 'Hot Line') as MenuItem['station'],
    prepMinutes: Math.max(1, Number(req.body?.prepMinutes ?? 12)),
    dietaryTags: Array.isArray(req.body?.dietaryTags) ? req.body.dietaryTags.map(String) : [],
    available: req.body?.available !== false,
    imageUrl: sanitizeUrl(req.body?.imageUrl),
    accentTone: (['aubergine', 'burnt', 'olive', 'cream'].includes(req.body?.accentTone) ? req.body.accentTone : 'aubergine') as MenuItem['accentTone'],
    createdAt: new Date().toISOString(),
  };
  items.push(created);
  writeJson('menu_items.json', items);
  res.status(201).json(created);
});

app.put('/api/menu/:id', requireAuth, requireRoles(['owner', 'manager', 'kitchen']), (req, res) => {
  const items = readJson<MenuItem[]>('menu_items.json', []);
  const idx = items.findIndex((i) => i.id === req.params.id);
  if (idx === -1) { res.status(404).json({ error: 'Menu item not found.' }); return; }
  const current = items[idx];
  const price = req.body?.price !== undefined ? Number(req.body.price) : current.price;
  if (Number.isNaN(price) || price < 0) {
    res.status(400).json({ error: 'Please provide a valid non-negative price.' });
    return;
  }
  items[idx] = {
    ...current,
    categoryId: String(req.body?.categoryId ?? current.categoryId),
    name: String(req.body?.name ?? current.name).trim() || current.name,
    description: String(req.body?.description ?? current.description).trim(),
    price: Number(price.toFixed(2)),
    station: (req.body?.station ?? current.station) as MenuItem['station'],
    prepMinutes: Math.max(1, Number(req.body?.prepMinutes ?? current.prepMinutes)),
    dietaryTags: Array.isArray(req.body?.dietaryTags) ? req.body.dietaryTags.map(String) : current.dietaryTags,
    available: req.body?.available !== undefined ? Boolean(req.body.available) : current.available,
    imageUrl: req.body?.imageUrl !== undefined ? sanitizeUrl(req.body.imageUrl) : current.imageUrl,
    accentTone: (['aubergine', 'burnt', 'olive', 'cream'].includes(req.body?.accentTone) ? req.body.accentTone : current.accentTone) as MenuItem['accentTone'],
  };
  writeJson('menu_items.json', items);
  res.json(items[idx]);
});

app.delete('/api/menu/:id', requireAuth, requireRoles(['owner', 'manager']), (req, res) => {
  const items = readJson<MenuItem[]>('menu_items.json', []).filter((i) => i.id !== req.params.id);
  writeJson('menu_items.json', items);
  const recipes = readJson<Recipe[]>('recipes.json', []).filter((r) => r.menuItemId !== req.params.id);
  writeJson('recipes.json', recipes);
  res.json({ ok: true });
});

// Tables
app.post('/api/tables', requireAuth, requireRoles(['owner', 'manager']), (req, res) => {
  const number = String(req.body?.number ?? '').trim();
  const capacity = Number(req.body?.capacity ?? 2);
  if (!number || Number.isNaN(capacity) || capacity < 1) {
    res.status(400).json({ error: 'Table number and valid capacity are required.' });
    return;
  }
  const tables = readJson<RestaurantTable[]>('tables.json', []);
  if (tables.some((t) => t.number.toLowerCase() === number.toLowerCase())) {
    res.status(409).json({ error: 'That table number already exists.' });
    return;
  }
  const created: RestaurantTable = {
    id: makeId('tbl'),
    number,
    section: (req.body?.section ?? 'Main Dining') as RestaurantTable['section'],
    capacity: Math.round(capacity),
    status: (req.body?.status ?? 'available') as RestaurantTable['status'],
    currentOrderId: null,
    currentReservationId: null,
    notes: String(req.body?.notes ?? '').trim(),
  };
  tables.push(created);
  writeJson('tables.json', tables);
  res.status(201).json(created);
});

app.put('/api/tables/:id', requireAuth, requireRoles(['owner', 'manager', 'service']), (req, res) => {
  const tables = readJson<RestaurantTable[]>('tables.json', []);
  const idx = tables.findIndex((t) => t.id === req.params.id);
  if (idx === -1) { res.status(404).json({ error: 'Table not found.' }); return; }
  const current = tables[idx];
  const nextStatus = (req.body?.status ?? current.status) as RestaurantTable['status'];
  tables[idx] = {
    ...current,
    number: String(req.body?.number ?? current.number).trim() || current.number,
    section: (req.body?.section ?? current.section) as RestaurantTable['section'],
    capacity: Math.max(1, Number(req.body?.capacity ?? current.capacity)),
    status: nextStatus,
    notes: String(req.body?.notes ?? current.notes).trim(),
    currentOrderId: nextStatus === 'available' ? null : current.currentOrderId,
    currentReservationId: nextStatus === 'available' ? null : current.currentReservationId,
  };
  writeJson('tables.json', tables);
  res.json(tables[idx]);
});

app.delete('/api/tables/:id', requireAuth, requireRoles(['owner', 'manager']), (req, res) => {
  const tables = readJson<RestaurantTable[]>('tables.json', []).filter((t) => t.id !== req.params.id);
  writeJson('tables.json', tables);
  res.json({ ok: true });
});

// Reservations (linked to tables)
app.post('/api/reservations', requireAuth, requireRoles(['owner', 'manager', 'service']), (req, res) => {
  const guestName = String(req.body?.guestName ?? '').trim();
  const date = String(req.body?.date ?? '').trim();
  const time = String(req.body?.time ?? '').trim();
  const partySize = Number(req.body?.partySize ?? 2);
  if (!guestName || !date || !time || partySize < 1) {
    res.status(400).json({ error: 'Guest name, date, time, and party size are required.' });
    return;
  }
  const tableId = req.body?.tableId ? String(req.body.tableId) : null;
  const reservations = readJson<Reservation[]>('reservations.json', []);
  const tables = readJson<RestaurantTable[]>('tables.json', []);

  const created: Reservation = {
    id: makeId('res'),
    guestName,
    guestPhone: String(req.body?.guestPhone ?? '').trim(),
    guestEmail: String(req.body?.guestEmail ?? '').trim(),
    date,
    time,
    partySize: Math.round(partySize),
    tableId,
    status: (req.body?.status ?? 'confirmed') as Reservation['status'],
    notes: String(req.body?.notes ?? '').trim(),
    createdAt: new Date().toISOString(),
  };

  if (tableId) {
    const tbl = tables.find((t) => t.id === tableId);
    if (tbl && (created.status === 'confirmed' || created.status === 'seated')) {
      tbl.status = created.status === 'seated' ? 'seated' : 'reserved';
      tbl.currentReservationId = created.id;
      writeJson('tables.json', tables);
    }
  }

  reservations.unshift(created);
  writeJson('reservations.json', reservations);
  res.status(201).json({ reservation: created, tables });
});

app.put('/api/reservations/:id', requireAuth, requireRoles(['owner', 'manager', 'service']), (req, res) => {
  const reservations = readJson<Reservation[]>('reservations.json', []);
  const tables = readJson<RestaurantTable[]>('tables.json', []);
  const idx = reservations.findIndex((r) => r.id === req.params.id);
  if (idx === -1) { res.status(404).json({ error: 'Reservation not found.' }); return; }

  const prev = reservations[idx];
  const nextTableId = req.body?.tableId !== undefined ? (req.body.tableId || null) : prev.tableId;
  const nextStatus = (req.body?.status ?? prev.status) as Reservation['status'];

  // Release previous table if changed or closed
  if (prev.tableId && (prev.tableId !== nextTableId || ['completed', 'cancelled', 'no_show'].includes(nextStatus))) {
    const oldTbl = tables.find((t) => t.id === prev.tableId);
    if (oldTbl && oldTbl.currentReservationId === prev.id) {
      oldTbl.currentReservationId = null;
      if (!oldTbl.currentOrderId) {
        oldTbl.status = nextStatus === 'completed' ? 'clearing' : 'available';
      }
    }
  }

  // Assign new table
  if (nextTableId && (nextStatus === 'confirmed' || nextStatus === 'seated')) {
    const targetTbl = tables.find((t) => t.id === nextTableId);
    if (!targetTbl) {
      res.status(400).json({ error: 'Selected table was not found.' });
      return;
    }
    targetTbl.status = nextStatus === 'seated' ? 'seated' : 'reserved';
    targetTbl.currentReservationId = prev.id;
  }

  reservations[idx] = {
    ...prev,
    guestName: String(req.body?.guestName ?? prev.guestName).trim(),
    guestPhone: String(req.body?.guestPhone ?? prev.guestPhone).trim(),
    guestEmail: String(req.body?.guestEmail ?? prev.guestEmail).trim(),
    date: String(req.body?.date ?? prev.date).trim(),
    time: String(req.body?.time ?? prev.time).trim(),
    partySize: Math.max(1, Number(req.body?.partySize ?? prev.partySize)),
    tableId: nextTableId,
    status: nextStatus,
    notes: String(req.body?.notes ?? prev.notes).trim(),
  };

  writeJson('reservations.json', reservations);
  writeJson('tables.json', tables);
  res.json({ reservation: reservations[idx], tables });
});

app.delete('/api/reservations/:id', requireAuth, requireRoles(['owner', 'manager']), (req, res) => {
  const reservations = readJson<Reservation[]>('reservations.json', []);
  const target = reservations.find((r) => r.id === req.params.id);
  const tables = readJson<RestaurantTable[]>('tables.json', []);
  if (target?.tableId) {
    const tbl = tables.find((t) => t.id === target.tableId);
    if (tbl && tbl.currentReservationId === target.id) {
      tbl.currentReservationId = null;
      if (!tbl.currentOrderId) tbl.status = 'available';
      writeJson('tables.json', tables);
    }
  }
  writeJson('reservations.json', reservations.filter((r) => r.id !== req.params.id));
  res.json({ ok: true, tables });
});

// Orders (linked to menu items, tables, kitchen tickets, and inventory recipes)
app.post('/api/orders', requireAuth, requireRoles(['owner', 'manager', 'service']), (req: AuthedRequest, res) => {
  const settings = readJson<RestaurantSettings>('settings.json', {} as RestaurantSettings);
  const menuItems = readJson<MenuItem[]>('menu_items.json', []);
  const tables = readJson<RestaurantTable[]>('tables.json', []);
  const orders = readJson<OrderRecord[]>('orders.json', []);
  const tickets = readJson<KitchenTicket[]>('kitchen_tickets.json', []);

  const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
  if (rawItems.length === 0) {
    res.status(400).json({ error: 'Add at least one menu item to place an order.' });
    return;
  }

  const orderItems: OrderItem[] = [];
  for (const raw of rawItems) {
    const menuItem = menuItems.find((m) => m.id === raw.menuItemId);
    if (!menuItem) {
      res.status(400).json({ error: 'One of the selected menu items no longer exists.' });
      return;
    }
    const qty = Math.max(1, Math.round(Number(raw.quantity ?? 1)));
    orderItems.push({
      id: makeId('oi'),
      menuItemId: menuItem.id,
      name: menuItem.name,
      unitPrice: menuItem.price,
      quantity: qty,
      station: menuItem.station,
      notes: String(raw.notes ?? '').trim(),
      completed: false,
    });
  }

  const type = req.body?.type === 'takeout' ? 'takeout' : 'dine_in';
  const tableId = type === 'dine_in' && req.body?.tableId ? String(req.body.tableId) : null;
  const linkedTable = tableId ? tables.find((t) => t.id === tableId) ?? null : null;
  const nextNumber = `ROS-${1044 + orders.length}`;
  const totals = recalcOrderTotals(orderItems, settings);
  const now = new Date().toISOString();
  const priority = (['standard', 'rush', 'vip'].includes(req.body?.priority) ? req.body.priority : 'standard') as OrderRecord['priority'];

  const order: OrderRecord = {
    id: makeId('ord'),
    orderNumber: nextNumber,
    type,
    tableId: linkedTable?.id ?? null,
    tableNumber: linkedTable?.number ?? null,
    guestName: String(req.body?.guestName ?? (linkedTable ? `Table ${linkedTable.number}` : 'Takeout guest')).trim(),
    serverName: String(req.body?.serverName ?? req.sessionUser?.name ?? 'Staff').trim(),
    items: orderItems,
    ...totals,
    taxRate: settings.taxRate,
    serviceChargeRate: settings.serviceChargeRate,
    status: 'in_kitchen',
    priority,
    paymentStatus: 'unpaid',
    paymentMethod: null,
    paidAt: null,
    inventoryDeducted: false,
    notes: String(req.body?.notes ?? '').trim(),
    createdAt: now,
    updatedAt: now,
  };

  // Deduct recipe ingredients once on creation
  const invResult = deductInventoryForOrder(order);
  order.inventoryDeducted = invResult.deducted || order.inventoryDeducted;

  // Create linked kitchen ticket
  const ticket: KitchenTicket = {
    id: makeId('kt'),
    orderId: order.id,
    orderNumber: order.orderNumber,
    tableLabel: linkedTable ? `Table ${linkedTable.number}` : 'Takeout',
    type: order.type,
    priority: order.priority,
    status: 'new',
    items: orderItems.map((i) => ({
      orderItemId: i.id,
      menuItemId: i.menuItemId,
      name: i.name,
      quantity: i.quantity,
      station: i.station,
      notes: i.notes,
      completed: false,
    })),
    createdAt: now,
    updatedAt: now,
  };

  if (linkedTable) {
    linkedTable.status = 'seated';
    linkedTable.currentOrderId = order.id;
    writeJson('tables.json', tables);
  }

  orders.unshift(order);
  tickets.unshift(ticket);
  writeJson('orders.json', orders);
  writeJson('kitchen_tickets.json', tickets);

  res.status(201).json({
    order,
    ticket,
    tables,
    ingredients: readJson<Ingredient[]>('ingredients.json', []),
    lowStockCount: invResult.lowStockCount,
  });
});

app.put('/api/orders/:id', requireAuth, (req: AuthedRequest, res) => {
  const orders = readJson<OrderRecord[]>('orders.json', []);
  const tickets = readJson<KitchenTicket[]>('kitchen_tickets.json', []);
  const tables = readJson<RestaurantTable[]>('tables.json', []);
  const idx = orders.findIndex((o) => o.id === req.params.id);
  if (idx === -1) { res.status(404).json({ error: 'Order not found.' }); return; }

  const order = orders[idx];
  const nextStatus = (req.body?.status ?? order.status) as OrderStatus;
  order.status = nextStatus;
  if (req.body?.notes !== undefined) order.notes = String(req.body.notes).trim();
  if (req.body?.priority && ['standard', 'rush', 'vip'].includes(req.body.priority)) {
    order.priority = req.body.priority;
  }

  if (req.body?.recordPayment && req.body?.paymentMethod) {
    const method = String(req.body.paymentMethod) as PaymentMethod;
    if (['card_simulated', 'cash_simulated', 'split_simulated'].includes(method)) {
      order.paymentStatus = 'paid_simulated';
      order.paymentMethod = method;
      order.paidAt = new Date().toISOString();
      order.status = 'completed';
    }
  }

  // Ensure recipe inventory deduction occurred when entering kitchen or completed
  if (['in_kitchen', 'ready', 'served', 'completed'].includes(order.status) && !order.inventoryDeducted) {
    const result = deductInventoryForOrder(order);
    order.inventoryDeducted = result.deducted;
  }

  order.updatedAt = new Date().toISOString();

  // Sync linked kitchen ticket
  const ticket = tickets.find((t) => t.orderId === order.id);
  if (ticket) {
    if (order.status === 'pending') ticket.status = 'new';
    else if (order.status === 'in_kitchen') ticket.status = 'preparing';
    else if (order.status === 'ready') ticket.status = 'ready';
    else if (order.status === 'served' || order.status === 'completed' || order.status === 'cancelled') {
      ticket.status = 'completed';
      ticket.items.forEach((it) => { it.completed = true; });
    }
    ticket.priority = order.priority;
    ticket.updatedAt = order.updatedAt;
  }

  // Release table when completed or cancelled
  if ((order.status === 'completed' || order.status === 'cancelled') && order.tableId) {
    const tbl = tables.find((t) => t.id === order.tableId);
    if (tbl && tbl.currentOrderId === order.id) {
      tbl.currentOrderId = null;
      tbl.status = order.status === 'completed' ? 'clearing' : 'available';
    }
  }

  writeJson('orders.json', orders);
  writeJson('kitchen_tickets.json', tickets);
  writeJson('tables.json', tables);

  res.json({
    order,
    tickets,
    tables,
    ingredients: readJson<Ingredient[]>('ingredients.json', []),
  });
});

// Kitchen tickets (syncs status back to linked orders)
app.put('/api/kitchen/:id', requireAuth, (req, res) => {
  const tickets = readJson<KitchenTicket[]>('kitchen_tickets.json', []);
  const orders = readJson<OrderRecord[]>('orders.json', []);
  const idx = tickets.findIndex((t) => t.id === req.params.id);
  if (idx === -1) { res.status(404).json({ error: 'Kitchen ticket not found.' }); return; }

  const ticket = tickets[idx];
  const now = new Date().toISOString();

  if (req.body?.toggleOrderItemId) {
    const item = ticket.items.find((i) => i.orderItemId === req.body.toggleOrderItemId);
    if (item) {
      item.completed = !item.completed;
      const allDone = ticket.items.every((i) => i.completed);
      if (allDone && ticket.status !== 'completed') {
        ticket.status = 'ready';
      } else if (ticket.status === 'new' && item.completed) {
        ticket.status = 'preparing';
      }
    }
  }

  if (req.body?.status && ['new', 'preparing', 'ready', 'completed'].includes(req.body.status)) {
    ticket.status = req.body.status as TicketStatus;
    if (ticket.status === 'completed' || ticket.status === 'ready') {
      ticket.items.forEach((i) => { i.completed = true; });
    }
  }

  ticket.updatedAt = now;

  const order = orders.find((o) => o.id === ticket.orderId);
  if (order) {
    if (ticket.status === 'new') order.status = 'pending';
    else if (ticket.status === 'preparing') order.status = 'in_kitchen';
    else if (ticket.status === 'ready') order.status = 'ready';
    else if (ticket.status === 'completed' && order.status !== 'completed') order.status = 'served';

    order.items = order.items.map((oi) => {
      const ktItem = ticket.items.find((k) => k.orderItemId === oi.id);
      return ktItem ? { ...oi, completed: ktItem.completed } : oi;
    });
    if (!order.inventoryDeducted && ['in_kitchen', 'ready', 'served'].includes(order.status)) {
      const invRes = deductInventoryForOrder(order);
      order.inventoryDeducted = invRes.deducted;
    }
    order.updatedAt = now;
  }

  writeJson('kitchen_tickets.json', tickets);
  writeJson('orders.json', orders);
  res.json({
    ticket,
    orders,
    ingredients: readJson<Ingredient[]>('ingredients.json', []),
  });
});

// Ingredients
app.post('/api/ingredients', requireAuth, requireRoles(['owner', 'manager', 'kitchen']), (req, res) => {
  const name = String(req.body?.name ?? '').trim();
  if (!name) { res.status(400).json({ error: 'Ingredient name is required.' }); return; }
  const ingredients = readJson<Ingredient[]>('ingredients.json', []);
  const created: Ingredient = {
    id: makeId('ing'),
    sku: String(req.body?.sku ?? `ING-${Math.floor(100 + Math.random() * 899)}`).trim(),
    name,
    category: String(req.body?.category ?? 'Pantry').trim(),
    quantity: Math.max(0, Number(req.body?.quantity ?? 0)),
    unit: (req.body?.unit ?? 'kg') as Ingredient['unit'],
    reorderThreshold: Math.max(0, Number(req.body?.reorderThreshold ?? 2)),
    unitCost: Math.max(0, Number(req.body?.unitCost ?? 0)),
    supplierId: req.body?.supplierId ? String(req.body.supplierId) : null,
    lastUpdated: new Date().toISOString(),
  };
  ingredients.push(created);
  writeJson('ingredients.json', ingredients);
  res.status(201).json(created);
});

app.put('/api/ingredients/:id', requireAuth, requireRoles(['owner', 'manager', 'kitchen']), (req, res) => {
  const ingredients = readJson<Ingredient[]>('ingredients.json', []);
  const idx = ingredients.findIndex((i) => i.id === req.params.id);
  if (idx === -1) { res.status(404).json({ error: 'Ingredient not found.' }); return; }
  const curr = ingredients[idx];
  const adjustDelta = req.body?.adjustDelta !== undefined ? Number(req.body.adjustDelta) : null;
  const nextQty = adjustDelta !== null
    ? Math.max(0, Number((curr.quantity + adjustDelta).toFixed(3)))
    : Math.max(0, Number(req.body?.quantity ?? curr.quantity));

  ingredients[idx] = {
    ...curr,
    sku: String(req.body?.sku ?? curr.sku).trim(),
    name: String(req.body?.name ?? curr.name).trim(),
    category: String(req.body?.category ?? curr.category).trim(),
    quantity: nextQty,
    unit: (req.body?.unit ?? curr.unit) as Ingredient['unit'],
    reorderThreshold: Math.max(0, Number(req.body?.reorderThreshold ?? curr.reorderThreshold)),
    unitCost: Math.max(0, Number(req.body?.unitCost ?? curr.unitCost)),
    supplierId: req.body?.supplierId !== undefined ? (req.body.supplierId || null) : curr.supplierId,
    lastUpdated: new Date().toISOString(),
  };
  writeJson('ingredients.json', ingredients);
  res.json(ingredients[idx]);
});

app.delete('/api/ingredients/:id', requireAuth, requireRoles(['owner', 'manager']), (req, res) => {
  const ingredients = readJson<Ingredient[]>('ingredients.json', []).filter((i) => i.id !== req.params.id);
  writeJson('ingredients.json', ingredients);
  res.json({ ok: true });
});

// Recipes
app.put('/api/recipes/:menuItemId', requireAuth, requireRoles(['owner', 'manager', 'kitchen']), (req, res) => {
  const recipes = readJson<Recipe[]>('recipes.json', []);
  const lines = Array.isArray(req.body?.lines)
    ? req.body.lines
        .filter((l: { ingredientId?: string; quantity?: number }) => l.ingredientId && Number(l.quantity) > 0)
        .map((l: { ingredientId: string; quantity: number }) => ({
          ingredientId: String(l.ingredientId),
          quantity: Number(l.quantity),
        }))
    : [];

  const idx = recipes.findIndex((r) => r.menuItemId === req.params.menuItemId);
  const record: Recipe = {
    id: idx !== -1 ? recipes[idx].id : makeId('rec'),
    menuItemId: req.params.menuItemId,
    yieldServings: Math.max(1, Number(req.body?.yieldServings ?? 1)),
    notes: String(req.body?.notes ?? '').trim(),
    lines,
    updatedAt: new Date().toISOString(),
  };
  if (idx !== -1) recipes[idx] = record;
  else recipes.push(record);
  writeJson('recipes.json', recipes);
  res.json(record);
});

// Suppliers & Purchase Orders
app.post('/api/suppliers', requireAuth, requireRoles(['owner', 'manager']), (req, res) => {
  const name = String(req.body?.name ?? '').trim();
  if (!name) { res.status(400).json({ error: 'Supplier name is required.' }); return; }
  const suppliers = readJson<Supplier[]>('suppliers.json', []);
  const created: Supplier = {
    id: makeId('sup'),
    name,
    contactName: String(req.body?.contactName ?? '').trim(),
    phone: String(req.body?.phone ?? '').trim(),
    email: String(req.body?.email ?? '').trim(),
    category: String(req.body?.category ?? 'General').trim(),
    leadTimeDays: Math.max(1, Number(req.body?.leadTimeDays ?? 2)),
    paymentTerms: String(req.body?.paymentTerms ?? 'Net 15').trim(),
    address: String(req.body?.address ?? '').trim(),
    notes: String(req.body?.notes ?? '').trim(),
    purchaseOrders: [],
  };
  suppliers.push(created);
  writeJson('suppliers.json', suppliers);
  res.status(201).json(created);
});

app.put('/api/suppliers/:id', requireAuth, requireRoles(['owner', 'manager']), (req, res) => {
  const suppliers = readJson<Supplier[]>('suppliers.json', []);
  const idx = suppliers.findIndex((s) => s.id === req.params.id);
  if (idx === -1) { res.status(404).json({ error: 'Supplier not found.' }); return; }
  suppliers[idx] = {
    ...suppliers[idx],
    name: String(req.body?.name ?? suppliers[idx].name).trim(),
    contactName: String(req.body?.contactName ?? suppliers[idx].contactName).trim(),
    phone: String(req.body?.phone ?? suppliers[idx].phone).trim(),
    email: String(req.body?.email ?? suppliers[idx].email).trim(),
    category: String(req.body?.category ?? suppliers[idx].category).trim(),
    leadTimeDays: Math.max(1, Number(req.body?.leadTimeDays ?? suppliers[idx].leadTimeDays)),
    paymentTerms: String(req.body?.paymentTerms ?? suppliers[idx].paymentTerms).trim(),
    address: String(req.body?.address ?? suppliers[idx].address).trim(),
    notes: String(req.body?.notes ?? suppliers[idx].notes).trim(),
  };
  writeJson('suppliers.json', suppliers);
  res.json(suppliers[idx]);
});

app.post('/api/suppliers/:id/purchase-orders', requireAuth, requireRoles(['owner', 'manager']), (req, res) => {
  const suppliers = readJson<Supplier[]>('suppliers.json', []);
  const ingredients = readJson<Ingredient[]>('ingredients.json', []);
  const supplier = suppliers.find((s) => s.id === req.params.id);
  if (!supplier) { res.status(404).json({ error: 'Supplier not found.' }); return; }

  const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
  if (rawItems.length === 0) {
    res.status(400).json({ error: 'Add at least one ingredient to the purchase order.' });
    return;
  }

  const poItems = rawItems
    .map((r: { ingredientId: string; quantity: number }) => {
      const ing = ingredients.find((i) => i.id === r.ingredientId);
      if (!ing || Number(r.quantity) <= 0) return null;
      return {
        ingredientId: ing.id,
        ingredientName: ing.name,
        quantity: Number(r.quantity),
        unit: ing.unit,
        unitCost: ing.unitCost,
      };
    })
    .filter(Boolean) as SupplierPurchaseOrder['items'];

  const totalAmount = Number(poItems.reduce((sum, i) => sum + i.quantity * i.unitCost, 0).toFixed(2));
  const today = new Date().toISOString().slice(0, 10);
  const expected = new Date(Date.now() + supplier.leadTimeDays * 86_400_000).toISOString().slice(0, 10);

  const po: SupplierPurchaseOrder = {
    id: makeId('po'),
    poNumber: `PO-${Math.floor(2050 + Math.random() * 800)}`,
    orderDate: today,
    expectedDate: String(req.body?.expectedDate ?? expected),
    status: 'ordered',
    items: poItems,
    totalAmount,
    receivedAt: null,
  };
  supplier.purchaseOrders.unshift(po);
  writeJson('suppliers.json', suppliers);
  res.status(201).json({ supplier, po });
});

app.post('/api/suppliers/:id/purchase-orders/:poId/receive', requireAuth, requireRoles(['owner', 'manager', 'kitchen']), (req, res) => {
  const suppliers = readJson<Supplier[]>('suppliers.json', []);
  const ingredients = readJson<Ingredient[]>('ingredients.json', []);
  const expenses = readJson<ExpenseRecord[]>('expenses.json', []);

  const supplier = suppliers.find((s) => s.id === req.params.id);
  const po = supplier?.purchaseOrders.find((p) => p.id === req.params.poId);
  if (!supplier || !po) { res.status(404).json({ error: 'Purchase order not found.' }); return; }
  if (po.status === 'received') {
    res.status(400).json({ error: 'This purchase order has already been received.' });
    return;
  }

  po.status = 'received';
  po.receivedAt = new Date().toISOString();

  for (const line of po.items) {
    const ing = ingredients.find((i) => i.id === line.ingredientId);
    if (ing) {
      ing.quantity = Number((ing.quantity + line.quantity).toFixed(3));
      ing.lastUpdated = new Date().toISOString();
    }
  }

  expenses.unshift({
    id: makeId('exp'),
    date: new Date().toISOString().slice(0, 10),
    category: 'Food & Beverage',
    vendor: supplier.name,
    description: `Received delivery ${po.poNumber}`,
    amount: po.totalAmount,
    paymentMethod: 'Invoice simulated',
    status: 'paid_simulated',
    notes: 'Auto recorded from supplier purchase order receipt',
    createdAt: new Date().toISOString(),
  });

  writeJson('suppliers.json', suppliers);
  writeJson('ingredients.json', ingredients);
  writeJson('expenses.json', expenses);
  res.json({ supplier, ingredients, expenses });
});

// Staff & Attendance
app.post('/api/staff', requireAuth, requireRoles(['owner', 'manager']), (req, res) => {
  const name = String(req.body?.name ?? '').trim();
  if (!name) { res.status(400).json({ error: 'Staff name is required.' }); return; }
  const staff = readJson<StaffMember[]>('staff.json', []);
  const created: StaffMember = {
    id: makeId('stf'),
    name,
    email: String(req.body?.email ?? '').trim(),
    phone: String(req.body?.phone ?? '').trim(),
    role: (['owner', 'manager', 'kitchen', 'service'].includes(req.body?.role) ? req.body.role : 'service') as UserRole,
    jobTitle: String(req.body?.jobTitle ?? 'Team Member').trim(),
    hourlyRate: Math.max(0, Number(req.body?.hourlyRate ?? 20)),
    hireDate: String(req.body?.hireDate ?? new Date().toISOString().slice(0, 10)),
    active: true,
    attendance: [],
  };
  staff.push(created);
  writeJson('staff.json', staff);
  res.status(201).json(created);
});

app.put('/api/staff/:id', requireAuth, requireRoles(['owner', 'manager']), (req, res) => {
  const staff = readJson<StaffMember[]>('staff.json', []);
  const idx = staff.findIndex((s) => s.id === req.params.id);
  if (idx === -1) { res.status(404).json({ error: 'Staff member not found.' }); return; }
  const curr = staff[idx];
  staff[idx] = {
    ...curr,
    name: String(req.body?.name ?? curr.name).trim(),
    email: String(req.body?.email ?? curr.email).trim(),
    phone: String(req.body?.phone ?? curr.phone).trim(),
    role: (req.body?.role ?? curr.role) as UserRole,
    jobTitle: String(req.body?.jobTitle ?? curr.jobTitle).trim(),
    hourlyRate: Math.max(0, Number(req.body?.hourlyRate ?? curr.hourlyRate)),
    active: req.body?.active !== undefined ? Boolean(req.body.active) : curr.active,
  };
  writeJson('staff.json', staff);
  res.json(staff[idx]);
});

app.post('/api/staff/:id/attendance', requireAuth, requireRoles(['owner', 'manager']), (req, res) => {
  const staff = readJson<StaffMember[]>('staff.json', []);
  const member = staff.find((s) => s.id === req.params.id);
  if (!member) { res.status(404).json({ error: 'Staff member not found.' }); return; }

  const today = String(req.body?.date ?? new Date().toISOString().slice(0, 10));
  const status = req.body?.status as StaffMember['attendance'][number]['status'];
  const nowTime = new Date().toTimeString().slice(0, 5);
  let record = member.attendance.find((a) => a.date === today);
  if (!record) {
    record = { date: today, status, clockIn: status === 'clocked_in' ? nowTime : null, clockOut: null };
    member.attendance.unshift(record);
  } else {
    record.status = status;
    if (status === 'clocked_in' && !record.clockIn) record.clockIn = nowTime;
    if (status === 'clocked_out') record.clockOut = nowTime;
  }
  writeJson('staff.json', staff);
  res.json(member);
});

// Shifts
app.post('/api/shifts', requireAuth, requireRoles(['owner', 'manager']), (req, res) => {
  const staffId = String(req.body?.staffId ?? '').trim();
  const date = String(req.body?.date ?? '').trim();
  const startTime = String(req.body?.startTime ?? '').trim();
  const endTime = String(req.body?.endTime ?? '').trim();
  if (!staffId || !date || !startTime || !endTime) {
    res.status(400).json({ error: 'Staff member, date, start time, and end time are required.' });
    return;
  }
  if (endTime <= startTime) {
    res.status(400).json({ error: 'Shift end time must be after start time.' });
    return;
  }
  const shifts = readJson<ShiftRecord[]>('shifts.json', []);
  const created: ShiftRecord = {
    id: makeId('shf'),
    staffId,
    date,
    startTime,
    endTime,
    station: String(req.body?.station ?? 'Dining Room').trim(),
    notes: String(req.body?.notes ?? '').trim(),
  };
  shifts.push(created);
  writeJson('shifts.json', shifts);
  res.status(201).json(created);
});

app.delete('/api/shifts/:id', requireAuth, requireRoles(['owner', 'manager']), (req, res) => {
  const shifts = readJson<ShiftRecord[]>('shifts.json', []).filter((s) => s.id !== req.params.id);
  writeJson('shifts.json', shifts);
  res.json({ ok: true });
});

// Expenses
app.post('/api/expenses', requireAuth, requireRoles(['owner', 'manager']), (req, res) => {
  const vendor = String(req.body?.vendor ?? '').trim();
  const amount = Number(req.body?.amount ?? 0);
  if (!vendor || Number.isNaN(amount) || amount <= 0) {
    res.status(400).json({ error: 'Vendor name and positive amount are required.' });
    return;
  }
  const expenses = readJson<ExpenseRecord[]>('expenses.json', []);
  const created: ExpenseRecord = {
    id: makeId('exp'),
    date: String(req.body?.date ?? new Date().toISOString().slice(0, 10)),
    category: (req.body?.category ?? 'Supplies') as ExpenseRecord['category'],
    vendor,
    description: String(req.body?.description ?? '').trim(),
    amount: Number(amount.toFixed(2)),
    paymentMethod: String(req.body?.paymentMethod ?? 'Card simulated').trim(),
    status: req.body?.status === 'pending' ? 'pending' : 'paid_simulated',
    notes: String(req.body?.notes ?? '').trim(),
    createdAt: new Date().toISOString(),
  };
  expenses.unshift(created);
  writeJson('expenses.json', expenses);
  res.status(201).json(created);
});

app.put('/api/expenses/:id', requireAuth, requireRoles(['owner', 'manager']), (req, res) => {
  const expenses = readJson<ExpenseRecord[]>('expenses.json', []);
  const idx = expenses.findIndex((e) => e.id === req.params.id);
  if (idx === -1) { res.status(404).json({ error: 'Expense not found.' }); return; }
  const curr = expenses[idx];
  expenses[idx] = {
    ...curr,
    status: req.body?.status === 'pending' ? 'pending' : 'paid_simulated',
    notes: req.body?.notes !== undefined ? String(req.body.notes).trim() : curr.notes,
  };
  writeJson('expenses.json', expenses);
  res.json(expenses[idx]);
});

app.delete('/api/expenses/:id', requireAuth, requireRoles(['owner', 'manager']), (req, res) => {
  const expenses = readJson<ExpenseRecord[]>('expenses.json', []).filter((e) => e.id !== req.params.id);
  writeJson('expenses.json', expenses);
  res.json({ ok: true });
});

// Backups
app.post('/api/backups', requireAuth, requireRoles(['owner']), (_req, res) => {
  const snapshot = createBackupSnapshot();
  res.status(201).json({ entry: snapshot.entry, backups: listBackups() });
});

app.get('/api/backups/:filename', requireAuth, requireRoles(['owner']), (req, res) => {
  const content = readBackupFile(String(req.params.filename));
  if (!content) {
    res.status(404).json({ error: 'Backup file not found.' });
    return;
  }
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', `attachment; filename="${String(req.params.filename).replace(/[^A-Za-z0-9.-]/g, '')}"`);
  res.send(content);
});

// CSV Exports
app.get('/api/export/:type', requireAuth, (req, res) => {
  const exportType = String(req.params.type);
  let rows: string[][] = [];

  if (exportType === 'orders') {
    const orders = readJson<OrderRecord[]>('orders.json', []);
    rows = [
      ['Order Number', 'Type', 'Table', 'Guest', 'Server', 'Status', 'Payment', 'Subtotal', 'Tax', 'Service Charge', 'Total', 'Created At'],
      ...orders.map((o) => [
        o.orderNumber, o.type, o.tableNumber ?? 'Takeout', o.guestName, o.serverName,
        o.status, o.paymentStatus, o.subtotal.toFixed(2), o.taxAmount.toFixed(2),
        o.serviceChargeAmount.toFixed(2), o.total.toFixed(2), o.createdAt,
      ]),
    ];
  } else if (exportType === 'inventory') {
    const ingredients = readJson<Ingredient[]>('ingredients.json', []);
    rows = [
      ['SKU', 'Name', 'Category', 'Quantity', 'Unit', 'Reorder Threshold', 'Unit Cost', 'Stock Value'],
      ...ingredients.map((i) => [
        i.sku, i.name, i.category, String(i.quantity), i.unit,
        String(i.reorderThreshold), i.unitCost.toFixed(2), (i.quantity * i.unitCost).toFixed(2),
      ]),
    ];
  } else if (exportType === 'expenses') {
    const expenses = readJson<ExpenseRecord[]>('expenses.json', []);
    rows = [
      ['Date', 'Category', 'Vendor', 'Description', 'Amount', 'Payment Method', 'Status'],
      ...expenses.map((e) => [e.date, e.category, e.vendor, e.description, e.amount.toFixed(2), e.paymentMethod, e.status]),
    ];
  } else if (exportType === 'menu') {
    const menuItems = readJson<MenuItem[]>('menu_items.json', []);
    const categories = readJson<MenuCategory[]>('menu_categories.json', []);
    rows = [
      ['Name', 'Category', 'Station', 'Price', 'Prep Minutes', 'Available'],
      ...menuItems.map((m) => [
        m.name, categories.find((c) => c.id === m.categoryId)?.name ?? '', m.station,
        m.price.toFixed(2), String(m.prepMinutes), m.available ? 'Yes' : 'No',
      ]),
    ];
  } else {
    res.status(400).json({ error: 'Unsupported export type.' });
    return;
  }

  const csv = rows.map((row) => row.map(safeCsvCell).join(',')).join('\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="restaurantos-${exportType}.csv"`);
  res.send(csv);
});

async function start(): Promise<void> {
  const isProd = process.env.NODE_ENV === 'production';
  const PORT = Number(process.env.PORT ?? 3000);

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RestaurantOS running at http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start RestaurantOS server:', err);
  process.exit(1);
});
