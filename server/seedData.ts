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
    { id: 'item-duck', categoryId: 'cat-mains', name: 'Seared Duck Breast', description: 'Spiced quince jus, charred broccolini, crispy farro, thyme oil.', price: 36.0, station: 'Hot Line', prepMinutes: 22, dietaryTags: ['Dairy Free'], available: true, accentTone: 'burnt', createdAt: isoMinutesAgo(5800) },
    { id: 'item-halibut', categoryId: 'cat-mains', name: 'Wild Pacific Halibut', description: 'Fennel pollen crust, saffron fumet, fingerling potatoes, sea beans.', price: 38.5, station: 'Hot Line', prepMinutes: 20, dietaryTags: ['Gluten Free'], available: true, accentTone: 'olive', createdAt: isoMinutesAgo(5700) },
    { id: 'item-cauliflower', categoryId: 'cat-mains', name: 'Hearth Cauliflower Steak', description: 'Smoked almond romesco, golden raisins, pickled shallots, herb salad.', price: 26.0, station: 'Hot Line', prepMinutes: 18, dietaryTags: ['Vegan', 'Gluten Free'], available: true, accentTone: 'cream', createdAt: isoMinutesAgo(5600) },
    { id: 'item-agnolotti', categoryId: 'cat-pasta', name: 'Chanterelle Agnolotti', description: 'Brown butter, crispy sage, aged Parmigiano, black pepper.', price: 28.0, station: 'Hot Line', prepMinutes: 14, dietaryTags: ['Vegetarian'], available: true, accentTone: 'burnt', createdAt: isoMinutesAgo(5500) },
    { id: 'item-tagliatelle', categoryId: 'cat-pasta', name: 'Braised Lamb Tagliatelle', description: 'Eight hour shoulder ragu, rosemary gremolata, pecorino sardo.', price: 29.5, station: 'Hot Line', prepMinutes: 15, dietaryTags: [], available: true, accentTone: 'aubergine', createdAt: isoMinutesAgo(5400) },
    { id: 'item-tart', categoryId: 'cat-desserts', name: 'Burnt Honey Custard Tart', description: 'Flaky einkorn shell, flaky sea salt, creme fraiche.', price: 12.5, station: 'Pastry', prepMinutes: 6, dietaryTags: ['Vegetarian'], available: true, accentTone: 'cream', createdAt: isoMinutesAgo(5300) },
    { id: 'item-pavlova', categoryId: 'cat-desserts', name: 'Cardamom Pear Pavlova', description: 'Crisp meringue, poached bosc pear, toasted hazelnut chantilly.', price: 13.5, station: 'Pastry', prepMinutes: 7, dietaryTags: ['Gluten Free', 'Vegetarian'], available: true, accentTone: 'olive', createdAt: isoMinutesAgo(5200) },
    { id: 'item-spritz', categoryId: 'cat-drinks', name: 'Blood Orange Amaro Spritz', description: 'Bitter orange aperitivo, dry prosecco, rosemary sprig.', price: 14.5, station: 'Bar', prepMinutes: 4, dietaryTags: ['Vegan'], available: true, accentTone: 'burnt', createdAt: isoMinutesAgo(5100) },
    { id: 'item-verjus', categoryId: 'cat-drinks', name: 'Smoked Rosemary Verjus', description: 'House zero proof grape verjus, charred citrus, sparkling water.', price: 9.5, station: 'Bar', prepMinutes: 3, dietaryTags: ['Zero Proof', 'Vegan'], available: true, accentTone: 'olive', createdAt: isoMinutesAgo(5000) },
    { id: 'item-pinot', categoryId: 'cat-drinks', name: 'Willamette Valley Pinot Noir', description: '2022 single vineyard pour, bright cherry, cedar, soft finish.', price: 17.0, station: 'Bar', prepMinutes: 2, dietaryTags: ['Vegan'], available: true, accentTone: 'aubergine', createdAt: isoMinutesAgo(4900) },
  ];

  const tables: RestaurantTable[] = [
    { id: 'tbl-1', number: 'T1', section: 'Main Dining', capacity: 2, status: 'seated', currentOrderId: 'ord-101', currentReservationId: null, notes: 'Window banquette' },
    { id: 'tbl-2', number: 'T2', section: 'Main Dining', capacity: 4, status: 'seated', currentOrderId: 'ord-102', currentReservationId: 'res-201', notes: 'Booth near hearth' },
    { id: 'tbl-3', number: 'T3', section: 'Main Dining', capacity: 4, status: 'available', currentOrderId: null, currentReservationId: null, notes: '' },
    { id: 'tbl-4', number: 'T4', section: 'Main Dining', capacity: 6, status: 'reserved', currentOrderId: null, currentReservationId: 'res-202', notes: 'Round table for sharing' },
    { id: 'tbl-5', number: 'T5', section: 'Main Dining', capacity: 2, status: 'clearing', currentOrderId: null, currentReservationId: null, notes: 'Needs linen reset' },
    { id: 'tbl-6', number: 'P1', section: 'Patio', capacity: 4, status: 'available', currentOrderId: null, currentReservationId: null, notes: 'Under heater lamp' },
    { id: 'tbl-7', number: 'P2', section: 'Patio', capacity: 4, status: 'reserved', currentOrderId: null, currentReservationId: 'res-203', notes: 'Garden corner' },
    { id: 'tbl-8', number: 'B1', section: 'Bar', capacity: 2, status: 'seated', currentOrderId: 'ord-103', currentReservationId: null, notes: 'Chef counter view' },
    { id: 'tbl-9', number: 'B2', section: 'Bar', capacity: 3, status: 'available', currentOrderId: null, currentReservationId: null, notes: '' },
    { id: 'tbl-10', number: 'PR1', section: 'Private Room', capacity: 10, status: 'reserved', currentOrderId: null, currentReservationId: 'res-204', notes: 'Tasting menu setup' },
  ];

  const reservations: Reservation[] = [
    { id: 'res-201', guestName: 'Nadia Benali', guestPhone: '(503) 555-0142', guestEmail: 'nadia.benali@example.com', date: today, time: '18:30', partySize: 4, tableId: 'tbl-2', status: 'seated', notes: 'Anniversary dinner, one pescatarian', createdAt: isoMinutesAgo(1800) },
    { id: 'res-202', guestName: 'Thomas Lindholm', guestPhone: '(503) 555-0167', guestEmail: 'tlindholm@example.com', date: today, time: '19:45', partySize: 5, tableId: 'tbl-4', status: 'confirmed', notes: 'High chair requested', createdAt: isoMinutesAgo(1440) },
    { id: 'res-203', guestName: 'Priya Ramanathan', guestPhone: '(503) 555-0188', guestEmail: 'priya.r@example.com', date: today, time: '20:15', partySize: 3, tableId: 'tbl-7', status: 'confirmed', notes: 'Patio preference if dry', createdAt: isoMinutesAgo(960) },
    { id: 'res-204', guestName: 'David Kowalski', guestPhone: '(503) 555-0121', guestEmail: 'dkowalski@example.com', date: today, time: '20:30', partySize: 8, tableId: 'tbl-10', status: 'confirmed', notes: 'Wine pairing tasting for table', createdAt: isoMinutesAgo(2400) },
    { id: 'res-205', guestName: 'Hannah Okafor', guestPhone: '(503) 555-0155', guestEmail: 'hannah.okafor@example.com', date: tomorrow, time: '19:00', partySize: 2, tableId: null, status: 'confirmed', notes: 'Gluten free bread option', createdAt: isoMinutesAgo(320) },
    { id: 'res-206', guestName: 'Mateo Alvarez', guestPhone: '(503) 555-0173', guestEmail: 'mateo.a@example.com', date: yesterday, time: '19:30', partySize: 4, tableId: null, status: 'completed', notes: '', createdAt: isoMinutesAgo(3200) },
  ];

  const suppliers: Supplier[] = [
    {
      id: 'sup-1', name: 'Willamette Valley Creamery', contactName: 'Claire Novak', phone: '(503) 555-0211',
      email: 'orders@wvcreamery.example', category: 'Dairy & Cheese', leadTimeDays: 2, paymentTerms: 'Net 15',
      address: '112 Dairy Rd, McMinnville, OR', notes: 'Tuesday and Friday chilled delivery',
      purchaseOrders: [{
        id: 'po-1001', poNumber: 'PO-2041', orderDate: daysOffset(-3), expectedDate: daysOffset(-1), status: 'received',
        items: [
          { ingredientId: 'ing-burrata', ingredientName: 'Pugliese Burrata', quantity: 24, unit: 'pcs', unitCost: 3.9 },
          { ingredientId: 'ing-butter', ingredientName: 'Cultured Unsalted Butter', quantity: 8, unit: 'kg', unitCost: 11.5 },
        ],
        totalAmount: 185.6, receivedAt: isoMinutesAgo(1500),
      }],
    },
    {
      id: 'sup-2', name: 'Cascade Hearth Produce', contactName: 'Samir Patel', phone: '(503) 555-0244',
      email: 'dispatch@cascadeproduce.example', category: 'Seasonal Produce', leadTimeDays: 1, paymentTerms: 'Net 7',
      address: '890 Market St, Portland, OR', notes: 'Morning drop before 09:00',
      purchaseOrders: [{
        id: 'po-1002', poNumber: 'PO-2042', orderDate: today, expectedDate: tomorrow, status: 'in_transit',
        items: [
