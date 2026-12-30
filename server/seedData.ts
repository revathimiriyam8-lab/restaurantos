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
          { ingredientId: 'ing-figs', ingredientName: 'Mission Figs', quantity: 5, unit: 'kg', unitCost: 14.0 },
          { ingredientId: 'ing-chanterelles', ingredientName: 'Wild Chanterelles', quantity: 3, unit: 'kg', unitCost: 34.0 },
        ],
        totalAmount: 172.0, receivedAt: null,
      }],
    },
    {
      id: 'sup-3', name: 'Pacific Coast Line Catch', contactName: 'Owen Gallagher', phone: '(503) 555-0289',
      email: 'dock@pacificline.example', category: 'Meat & Seafood', leadTimeDays: 1, paymentTerms: 'Net 15',
      address: '45 Harbor Pier, Astoria, OR', notes: 'Call before 14:00 for next morning cut', purchaseOrders: [],
    },
    {
      id: 'sup-4', name: 'Columbia Grain & Pantry', contactName: 'Mei Lin Zhou', phone: '(503) 555-0263',
      email: 'sales@columbiagrain.example', category: 'Dry Goods & Oils', leadTimeDays: 4, paymentTerms: 'Net 30',
      address: '305 Mill Ave, Hood River, OR', notes: 'Bulk flour and cold pressed oils', purchaseOrders: [],
    },
  ];

  const ingredients: Ingredient[] = [
    { id: 'ing-burrata', sku: 'DRY-101', name: 'Pugliese Burrata', category: 'Dairy', quantity: 14, unit: 'pcs', reorderThreshold: 12, unitCost: 3.9, supplierId: 'sup-1', lastUpdated: isoMinutesAgo(180) },
    { id: 'ing-butter', sku: 'DRY-102', name: 'Cultured Unsalted Butter', category: 'Dairy', quantity: 6.4, unit: 'kg', reorderThreshold: 3, unitCost: 11.5, supplierId: 'sup-1', lastUpdated: isoMinutesAgo(240) },
    { id: 'ing-parm', sku: 'DRY-103', name: 'Aged Parmigiano', category: 'Dairy', quantity: 2.1, unit: 'kg', reorderThreshold: 2.5, unitCost: 26.0, supplierId: 'sup-1', lastUpdated: isoMinutesAgo(300) },
    { id: 'ing-figs', sku: 'PRD-201', name: 'Mission Figs', category: 'Produce', quantity: 1.8, unit: 'kg', reorderThreshold: 2.5, unitCost: 14.0, supplierId: 'sup-2', lastUpdated: isoMinutesAgo(120) },
    { id: 'ing-leeks', sku: 'PRD-202', name: 'Organic Leeks', category: 'Produce', quantity: 8.5, unit: 'kg', reorderThreshold: 4, unitCost: 5.2, supplierId: 'sup-2', lastUpdated: isoMinutesAgo(200) },
    { id: 'ing-chanterelles', sku: 'PRD-203', name: 'Wild Chanterelles', category: 'Produce', quantity: 1.2, unit: 'kg', reorderThreshold: 2.0, unitCost: 34.0, supplierId: 'sup-2', lastUpdated: isoMinutesAgo(90) },
    { id: 'ing-cauliflower', sku: 'PRD-204', name: 'Cauliflower Heads', category: 'Produce', quantity: 16, unit: 'pcs', reorderThreshold: 8, unitCost: 3.4, supplierId: 'sup-2', lastUpdated: isoMinutesAgo(260) },
    { id: 'ing-duck', sku: 'PRO-301', name: 'Duck Breast Fillet', category: 'Protein', quantity: 11, unit: 'pcs', reorderThreshold: 10, unitCost: 8.6, supplierId: 'sup-3', lastUpdated: isoMinutesAgo(150) },
    { id: 'ing-halibut', sku: 'PRO-302', name: 'Pacific Halibut Portion', category: 'Protein', quantity: 6, unit: 'pcs', reorderThreshold: 8, unitCost: 10.9, supplierId: 'sup-3', lastUpdated: isoMinutesAgo(100) },
    { id: 'ing-lamb', sku: 'PRO-303', name: 'Braised Lamb Shoulder', category: 'Protein', quantity: 5.2, unit: 'kg', reorderThreshold: 3, unitCost: 18.5, supplierId: 'sup-3', lastUpdated: isoMinutesAgo(310) },
    { id: 'ing-flour', sku: 'PAN-401', name: 'Tipo 00 Pasta Flour', category: 'Pantry', quantity: 18, unit: 'kg', reorderThreshold: 8, unitCost: 3.2, supplierId: 'sup-4', lastUpdated: isoMinutesAgo(500) },
    { id: 'ing-oil', sku: 'PAN-402', name: 'Cold Pressed Olive Oil', category: 'Pantry', quantity: 9.5, unit: 'L', reorderThreshold: 4, unitCost: 14.5, supplierId: 'sup-4', lastUpdated: isoMinutesAgo(400) },
    { id: 'ing-honey', sku: 'PAN-403', name: 'Wildflower Honey', category: 'Pantry', quantity: 1.4, unit: 'L', reorderThreshold: 1.5, unitCost: 16.0, supplierId: 'sup-4', lastUpdated: isoMinutesAgo(600) },
    { id: 'ing-pinot', sku: 'BEV-501', name: 'Willamette Pinot Noir', category: 'Beverage', quantity: 18, unit: 'pcs', reorderThreshold: 12, unitCost: 19.0, supplierId: 'sup-4', lastUpdated: isoMinutesAgo(480) },
  ];

  const recipes: Recipe[] = [
    { id: 'rec-burrata', menuItemId: 'item-burrata', yieldServings: 1, notes: 'Plate chilled burrata, torch fig halves briefly before service.', updatedAt: isoMinutesAgo(2000), lines: [{ ingredientId: 'ing-burrata', quantity: 1 }, { ingredientId: 'ing-figs', quantity: 0.12 }, { ingredientId: 'ing-oil', quantity: 0.02 }] },
    { id: 'rec-leeks', menuItemId: 'item-leeks', yieldServings: 1, notes: 'Char whole stalks directly over coals for 6 minutes.', updatedAt: isoMinutesAgo(1950), lines: [{ ingredientId: 'ing-leeks', quantity: 0.25 }, { ingredientId: 'ing-oil', quantity: 0.03 }, { ingredientId: 'ing-butter', quantity: 0.02 }] },
    { id: 'rec-duck', menuItemId: 'item-duck', yieldServings: 1, notes: 'Render skin cold start, rest 7 minutes before slicing.', updatedAt: isoMinutesAgo(1900), lines: [{ ingredientId: 'ing-duck', quantity: 1 }, { ingredientId: 'ing-butter', quantity: 0.03 }, { ingredientId: 'ing-honey', quantity: 0.015 }] },
    { id: 'rec-halibut', menuItemId: 'item-halibut', yieldServings: 1, notes: 'Baste gently with foaming butter and saffron stock.', updatedAt: isoMinutesAgo(1850), lines: [{ ingredientId: 'ing-halibut', quantity: 1 }, { ingredientId: 'ing-butter', quantity: 0.035 }, { ingredientId: 'ing-oil', quantity: 0.02 }] },
    { id: 'rec-cauliflower', menuItemId: 'item-cauliflower', yieldServings: 1, notes: 'Cut center slab 1.5 inches thick for even sear.', updatedAt: isoMinutesAgo(1800), lines: [{ ingredientId: 'ing-cauliflower', quantity: 0.5 }, { ingredientId: 'ing-oil', quantity: 0.04 }] },
    { id: 'rec-agnolotti', menuItemId: 'item-agnolotti', yieldServings: 1, notes: 'Finish pasta in pan with emulsion of butter and starchy water.', updatedAt: isoMinutesAgo(1750), lines: [{ ingredientId: 'ing-flour', quantity: 0.14 }, { ingredientId: 'ing-chanterelles', quantity: 0.11 }, { ingredientId: 'ing-butter', quantity: 0.045 }, { ingredientId: 'ing-parm', quantity: 0.03 }] },
    { id: 'rec-tagliatelle', menuItemId: 'item-tagliatelle', yieldServings: 1, notes: 'Top with lemon zest and chopped parsley gremolata.', updatedAt: isoMinutesAgo(1700), lines: [{ ingredientId: 'ing-flour', quantity: 0.15 }, { ingredientId: 'ing-lamb', quantity: 0.16 }, { ingredientId: 'ing-parm', quantity: 0.025 }] },
    { id: 'rec-tart', menuItemId: 'item-tart', yieldServings: 1, notes: 'Slice warmed tart and dust lightly with flaky salt.', updatedAt: isoMinutesAgo(1650), lines: [{ ingredientId: 'ing-honey', quantity: 0.04 }, { ingredientId: 'ing-butter', quantity: 0.04 }, { ingredientId: 'ing-flour', quantity: 0.08 }] },
    { id: 'rec-pinot', menuItemId: 'item-pinot', yieldServings: 1, notes: 'Standard 5 oz cellar pour (five pours per bottle).', updatedAt: isoMinutesAgo(1600), lines: [{ ingredientId: 'ing-pinot', quantity: 0.2 }] },
  ];

  const calcTotals = (items: Array<{ unitPrice: number; quantity: number }>) => {
    const subtotal = Number(items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0).toFixed(2));
    const taxAmount = Number((subtotal * (settings.taxRate / 100)).toFixed(2));
    const serviceChargeAmount = Number((subtotal * (settings.serviceChargeRate / 100)).toFixed(2));
    const total = Number((subtotal + taxAmount + serviceChargeAmount).toFixed(2));
    return { subtotal, taxAmount, serviceChargeAmount, total };
  };

  const ord101Items = [
    { id: 'oi-1', menuItemId: 'item-burrata', name: 'Charred Fig & Burrata', unitPrice: 16.5, quantity: 1, station: 'Cold Station' as const, notes: 'Extra saba', completed: true },
    { id: 'oi-2', menuItemId: 'item-duck', name: 'Seared Duck Breast', unitPrice: 36.0, quantity: 1, station: 'Hot Line' as const, notes: 'Medium rare', completed: false },
    { id: 'oi-3', menuItemId: 'item-agnolotti', name: 'Chanterelle Agnolotti', unitPrice: 28.0, quantity: 1, station: 'Hot Line' as const, notes: '', completed: false },
    { id: 'oi-4', menuItemId: 'item-pinot', name: 'Willamette Valley Pinot Noir', unitPrice: 17.0, quantity: 2, station: 'Bar' as const, notes: '', completed: true },
  ];
  const ord102Items = [
    { id: 'oi-5', menuItemId: 'item-leeks', name: 'Ember Roasted Leeks', unitPrice: 14.0, quantity: 2, station: 'Hot Line' as const, notes: 'Share plate', completed: false },
    { id: 'oi-6', menuItemId: 'item-halibut', name: 'Wild Pacific Halibut', unitPrice: 38.5, quantity: 2, station: 'Hot Line' as const, notes: 'No sea beans on one', completed: false },
    { id: 'oi-7', menuItemId: 'item-cauliflower', name: 'Hearth Cauliflower Steak', unitPrice: 26.0, quantity: 1, station: 'Hot Line' as const, notes: 'Allergy: no nuts', completed: false },
    { id: 'oi-8', menuItemId: 'item-spritz', name: 'Blood Orange Amaro Spritz', unitPrice: 14.5, quantity: 3, station: 'Bar' as const, notes: '', completed: true },
  ];
  const ord103Items = [
    { id: 'oi-9', menuItemId: 'item-tagliatelle', name: 'Braised Lamb Tagliatelle', unitPrice: 29.5, quantity: 1, station: 'Hot Line' as const, notes: '', completed: true },
    { id: 'oi-10', menuItemId: 'item-tart', name: 'Burnt Honey Custard Tart', unitPrice: 12.5, quantity: 1, station: 'Pastry' as const, notes: 'Hold until mains cleared', completed: false },
  ];
  const ord104Items = [
    { id: 'oi-11', menuItemId: 'item-duck', name: 'Seared Duck Breast', unitPrice: 36.0, quantity: 2, station: 'Hot Line' as const, notes: '', completed: true },
    { id: 'oi-12', menuItemId: 'item-burrata', name: 'Charred Fig & Burrata', unitPrice: 16.5, quantity: 1, station: 'Cold Station' as const, notes: '', completed: true },
    { id: 'oi-13', menuItemId: 'item-pavlova', name: 'Cardamom Pear Pavlova', unitPrice: 13.5, quantity: 2, station: 'Pastry' as const, notes: '', completed: true },
  ];
  const ord105Items = [
    { id: 'oi-14', menuItemId: 'item-halibut', name: 'Wild Pacific Halibut', unitPrice: 38.5, quantity: 1, station: 'Hot Line' as const, notes: '', completed: true },
    { id: 'oi-15', menuItemId: 'item-agnolotti', name: 'Chanterelle Agnolotti', unitPrice: 28.0, quantity: 2, station: 'Hot Line' as const, notes: '', completed: true },
    { id: 'oi-16', menuItemId: 'item-pinot', name: 'Willamette Valley Pinot Noir', unitPrice: 17.0, quantity: 2, station: 'Bar' as const, notes: '', completed: true },
  ];
  const ord106Items = [
    { id: 'oi-17', menuItemId: 'item-cauliflower', name: 'Hearth Cauliflower Steak', unitPrice: 26.0, quantity: 2, station: 'Hot Line' as const, notes: '', completed: true },
    { id: 'oi-18', menuItemId: 'item-verjus', name: 'Smoked Rosemary Verjus', unitPrice: 9.5, quantity: 2, station: 'Bar' as const, notes: '', completed: true },
  ];
  const ord107Items = [
    { id: 'oi-19', menuItemId: 'item-tagliatelle', name: 'Braised Lamb Tagliatelle', unitPrice: 29.5, quantity: 2, station: 'Hot Line' as const, notes: '', completed: true },
    { id: 'oi-20', menuItemId: 'item-leeks', name: 'Ember Roasted Leeks', unitPrice: 14.0, quantity: 1, station: 'Hot Line' as const, notes: '', completed: true },
    { id: 'oi-21', menuItemId: 'item-tart', name: 'Burnt Honey Custard Tart', unitPrice: 12.5, quantity: 2, station: 'Pastry' as const, notes: '', completed: true },
  ];

  const orders: OrderRecord[] = [
    { id: 'ord-101', orderNumber: 'ROS-1041', type: 'dine_in', tableId: 'tbl-1', tableNumber: 'T1', guestName: 'Walk in guest', serverName: 'Elena Morris', items: ord101Items, ...calcTotals(ord101Items), taxRate: settings.taxRate, serviceChargeRate: settings.serviceChargeRate, status: 'in_kitchen', priority: 'standard', paymentStatus: 'unpaid', paymentMethod: null, paidAt: null, inventoryDeducted: true, notes: 'Pace mains after starter clears', createdAt: isoMinutesAgo(18), updatedAt: isoMinutesAgo(6) },
    { id: 'ord-102', orderNumber: 'ROS-1042', type: 'dine_in', tableId: 'tbl-2', tableNumber: 'T2', guestName: 'Nadia Benali', serverName: 'Marcus Chen', items: ord102Items, ...calcTotals(ord102Items), taxRate: settings.taxRate, serviceChargeRate: settings.serviceChargeRate, status: 'pending', priority: 'rush', paymentStatus: 'unpaid', paymentMethod: null, paidAt: null, inventoryDeducted: false, notes: 'Anniversary table, nut allergy on cauliflower', createdAt: isoMinutesAgo(7), updatedAt: isoMinutesAgo(4) },
    { id: 'ord-103', orderNumber: 'ROS-1043', type: 'dine_in', tableId: 'tbl-8', tableNumber: 'B1', guestName: 'Bar seat 1', serverName: 'Elena Morris', items: ord103Items, ...calcTotals(ord103Items), taxRate: settings.taxRate, serviceChargeRate: settings.serviceChargeRate, status: 'ready', priority: 'vip', paymentStatus: 'unpaid', paymentMethod: null, paidAt: null, inventoryDeducted: true, notes: 'Regular guest, wine rep', createdAt: isoMinutesAgo(24), updatedAt: isoMinutesAgo(2) },
    { id: 'ord-104', orderNumber: 'ROS-1037', type: 'dine_in', tableId: null, tableNumber: 'T3', guestName: 'Rachel Kim', serverName: 'Elena Morris', items: ord104Items, ...calcTotals(ord104Items), taxRate: settings.taxRate, serviceChargeRate: settings.serviceChargeRate, status: 'completed', priority: 'standard', paymentStatus: 'paid_simulated', paymentMethod: 'card_simulated', paidAt: isoMinutesAgo(85), inventoryDeducted: true, notes: '', createdAt: isoMinutesAgo(135), updatedAt: isoMinutesAgo(85) },
    { id: 'ord-105', orderNumber: 'ROS-1038', type: 'dine_in', tableId: null, tableNumber: 'P1', guestName: 'Owen Park', serverName: 'Marcus Chen', items: ord105Items, ...calcTotals(ord105Items), taxRate: settings.taxRate, serviceChargeRate: settings.serviceChargeRate, status: 'completed', priority: 'standard', paymentStatus: 'paid_simulated', paymentMethod: 'split_simulated', paidAt: isoMinutesAgo(110), inventoryDeducted: true, notes: '', createdAt: isoMinutesAgo(170), updatedAt: isoMinutesAgo(110) },
    { id: 'ord-106', orderNumber: 'ROS-1039', type: 'takeout', tableId: null, tableNumber: null, guestName: 'Sonia Delgado', serverName: 'Elena Morris', items: ord106Items, ...calcTotals(ord106Items), taxRate: settings.taxRate, serviceChargeRate: settings.serviceChargeRate, status: 'completed', priority: 'standard', paymentStatus: 'paid_simulated', paymentMethod: 'card_simulated', paidAt: isoMinutesAgo(145), inventoryDeducted: true, notes: 'Eco cutlery included', createdAt: isoMinutesAgo(185), updatedAt: isoMinutesAgo(145) },
    { id: 'ord-107', orderNumber: 'ROS-1040', type: 'dine_in', tableId: null, tableNumber: 'T6', guestName: 'Mateo Alvarez', serverName: 'Marcus Chen', items: ord107Items, ...calcTotals(ord107Items), taxRate: settings.taxRate, serviceChargeRate: settings.serviceChargeRate, status: 'completed', priority: 'standard', paymentStatus: 'paid_simulated', paymentMethod: 'cash_simulated', paidAt: isoMinutesAgo(1240), inventoryDeducted: true, notes: '', createdAt: isoMinutesAgo(1310), updatedAt: isoMinutesAgo(1240) },
  ];

  const kitchenTickets: KitchenTicket[] = [
    { id: 'kt-101', orderId: 'ord-101', orderNumber: 'ROS-1041', tableLabel: 'Table T1', type: 'dine_in', priority: 'standard', status: 'preparing', items: ord101Items.map((i) => ({ orderItemId: i.id, menuItemId: i.menuItemId, name: i.name, quantity: i.quantity, station: i.station, notes: i.notes, completed: Boolean(i.completed) })), createdAt: isoMinutesAgo(18), updatedAt: isoMinutesAgo(6) },
    { id: 'kt-102', orderId: 'ord-102', orderNumber: 'ROS-1042', tableLabel: 'Table T2', type: 'dine_in', priority: 'rush', status: 'new', items: ord102Items.map((i) => ({ orderItemId: i.id, menuItemId: i.menuItemId, name: i.name, quantity: i.quantity, station: i.station, notes: i.notes, completed: Boolean(i.completed) })), createdAt: isoMinutesAgo(7), updatedAt: isoMinutesAgo(4) },
    { id: 'kt-103', orderId: 'ord-103', orderNumber: 'ROS-1043', tableLabel: 'Table B1', type: 'dine_in', priority: 'vip', status: 'ready', items: ord103Items.map((i) => ({ orderItemId: i.id, menuItemId: i.menuItemId, name: i.name, quantity: i.quantity, station: i.station, notes: i.notes, completed: Boolean(i.completed) })), createdAt: isoMinutesAgo(24), updatedAt: isoMinutesAgo(2) },
  ];

  const staff: StaffMember[] = [
    { id: 'stf-1', name: 'Clara Hendrick', email: 'clara@alderandfig.example', phone: '(503) 555-0301', role: 'owner', jobTitle: 'Proprietor & General Manager', hourlyRate: 48.0, hireDate: '2022-04-12', active: true, attendance: [{ date: today, status: 'clocked_in', clockIn: '13:30', clockOut: null }] },
    { id: 'stf-2', name: 'Julian Osei', email: 'julian@alderandfig.example', phone: '(503) 555-0308', role: 'manager', jobTitle: 'Floor Manager', hourlyRate: 32.5, hireDate: '2023-02-01', active: true, attendance: [{ date: today, status: 'clocked_in', clockIn: '14:45', clockOut: null }] },
    { id: 'stf-3', name: 'Marta Kowalczyk', email: 'marta@alderandfig.example', phone: '(503) 555-0314', role: 'kitchen', jobTitle: 'Executive Chef', hourlyRate: 42.0, hireDate: '2022-06-20', active: true, attendance: [{ date: today, status: 'clocked_in', clockIn: '12:00', clockOut: null }] },
    { id: 'stf-4', name: 'Diego Serrano', email: 'diego@alderandfig.example', phone: '(503) 555-0322', role: 'kitchen', jobTitle: 'Sous Chef (Hearth)', hourlyRate: 28.0, hireDate: '2023-09-10', active: true, attendance: [{ date: today, status: 'clocked_in', clockIn: '13:15', clockOut: null }] },
    { id: 'stf-5', name: 'Elena Morris', email: 'elena@alderandfig.example', phone: '(503) 555-0335', role: 'service', jobTitle: 'Lead Server', hourlyRate: 21.5, hireDate: '2024-01-15', active: true, attendance: [{ date: today, status: 'clocked_in', clockIn: '15:30', clockOut: null }] },
    { id: 'stf-6', name: 'Marcus Chen', email: 'marcus@alderandfig.example', phone: '(503) 555-0341', role: 'service', jobTitle: 'Server & Sommelier Support', hourlyRate: 22.0, hireDate: '2024-05-03', active: true, attendance: [{ date: today, status: 'scheduled', clockIn: null, clockOut: null }] },
  ];

  const shifts: ShiftRecord[] = [
    { id: 'shf-1', staffId: 'stf-1', date: today, startTime: '13:30', endTime: '22:00', station: 'Office & Floor', notes: 'Evening briefing at 16:00' },
    { id: 'shf-2', staffId: 'stf-2', date: today, startTime: '15:00', endTime: '23:00', station: 'Dining Room', notes: 'Close register & cashout' },
    { id: 'shf-3', staffId: 'stf-3', date: today, startTime: '12:00', endTime: '22:30', station: 'Expo & Pass', notes: 'Tasting prep for PR1' },
    { id: 'shf-4', staffId: 'stf-4', date: today, startTime: '13:00', endTime: '22:30', station: 'Hot Line', notes: 'Wood fire start at 14:00' },
    { id: 'shf-5', staffId: 'stf-5', date: today, startTime: '15:30', endTime: '23:00', station: 'Main Dining', notes: 'Section A' },
    { id: 'shf-6', staffId: 'stf-6', date: today, startTime: '16:30', endTime: '23:00', station: 'Patio & Bar', notes: 'Wine pairing assist' },
    { id: 'shf-7', staffId: 'stf-3', date: tomorrow, startTime: '12:00', endTime: '22:00', station: 'Expo & Pass', notes: 'Morning inventory count' },
    { id: 'shf-8', staffId: 'stf-5', date: tomorrow, startTime: '16:00', endTime: '22:30', station: 'Main Dining', notes: '' },
    { id: 'shf-9', staffId: 'stf-4', date: daysOffset(2), startTime: '13:00', endTime: '22:00', station: 'Hot Line', notes: '' },
    { id: 'shf-10', staffId: 'stf-2', date: daysOffset(2), startTime: '15:00', endTime: '22:30', station: 'Dining Room', notes: '' },
  ];

  const expenses: ExpenseRecord[] = [
    { id: 'exp-1', date: daysOffset(-1), category: 'Food & Beverage', vendor: 'Willamette Valley Creamery', description: 'Weekly dairy and burrata invoice #4821', amount: 185.6, paymentMethod: 'ACH simulated', status: 'paid_simulated', notes: 'Matched to PO-2041', createdAt: isoMinutesAgo(1500) },
    { id: 'exp-2', date: daysOffset(-2), category: 'Utilities', vendor: 'Pacific Gas & Electric', description: 'Monthly gas and hearth ventilation electric', amount: 642.18, paymentMethod: 'Card simulated', status: 'paid_simulated', notes: '', createdAt: isoMinutesAgo(2900) },
    { id: 'exp-3', date: daysOffset(-5), category: 'Rent', vendor: 'Hawthorne Property Group', description: 'Monthly dining room & kitchen lease', amount: 4850.0, paymentMethod: 'ACH simulated', status: 'paid_simulated', notes: '', createdAt: isoMinutesAgo(7200) },
    { id: 'exp-4', date: daysOffset(-3), category: 'Supplies', vendor: 'GreenLeaf Linen & Paper', description: 'Table linens, napkins, compostable takeout boxes', amount: 318.4, paymentMethod: 'Card simulated', status: 'paid_simulated', notes: '', createdAt: isoMinutesAgo(4100) },
    { id: 'exp-5', date: daysOffset(-1), category: 'Maintenance', vendor: 'Rose City Hood Service', description: 'Scheduled grease trap and hood filter cleaning', amount: 275.0, paymentMethod: 'Check simulated', status: 'pending', notes: 'Invoice due next Friday', createdAt: isoMinutesAgo(1100) },
    { id: 'exp-6', date: today, category: 'Food & Beverage', vendor: 'Cascade Hearth Produce', description: 'Figs and wild chanterelles express order', amount: 172.0, paymentMethod: 'Card simulated', status: 'pending', notes: 'PO-2042 in transit', createdAt: isoMinutesAgo(210) },
    { id: 'exp-7', date: daysOffset(-4), category: 'Marketing', vendor: 'Neighborhood Dining Guide', description: 'Autumn tasting menu editorial listing', amount: 240.0, paymentMethod: 'Card simulated', status: 'paid_simulated', notes: '', createdAt: isoMinutesAgo(5700) },
  ];

  seedIfMissing('settings.json', settings);
  seedIfMissing('menu_categories.json', categories);
  seedIfMissing('menu_items.json', menuItems);
  seedIfMissing('tables.json', tables);
  seedIfMissing('reservations.json', reservations);
  seedIfMissing('suppliers.json', suppliers);
  seedIfMissing('ingredients.json', ingredients);
  seedIfMissing('recipes.json', recipes);
  seedIfMissing('orders.json', orders);
  seedIfMissing('kitchen_tickets.json', kitchenTickets);
  seedIfMissing('staff.json', staff);
  seedIfMissing('shifts.json', shifts);
  seedIfMissing('expenses.json', expenses);
  seedIfMissing('users.json', []);
}

export function hashPassword(password: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash: derived, salt };
}

export function verifyPassword(password: string, storedHash: string, storedSalt: string): boolean {
  const derived = crypto.scryptSync(password, storedSalt, 64);
  const storedBuf = Buffer.from(storedHash, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}
