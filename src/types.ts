export type UserRole = 'owner' | 'manager' | 'kitchen' | 'service';

export type TableStatus = 'available' | 'seated' | 'reserved' | 'clearing';
export type TableSection = 'Main Dining' | 'Patio' | 'Bar' | 'Private Room';

export type ReservationStatus = 'confirmed' | 'seated' | 'completed' | 'cancelled' | 'no_show';

export type OrderType = 'dine_in' | 'takeout';
export type OrderStatus = 'pending' | 'in_kitchen' | 'ready' | 'served' | 'completed' | 'cancelled';
export type PaymentMethod = 'card_simulated' | 'cash_simulated' | 'split_simulated';
export type PaymentStatus = 'unpaid' | 'paid_simulated';

export type KitchenStation = 'Hot Line' | 'Cold Station' | 'Pastry' | 'Bar';
export type TicketPriority = 'standard' | 'rush' | 'vip';
export type TicketStatus = 'new' | 'preparing' | 'ready' | 'completed';

export type PurchaseOrderStatus = 'ordered' | 'in_transit' | 'received' | 'cancelled';
export type AttendanceStatus = 'clocked_in' | 'clocked_out' | 'scheduled' | 'absent' | 'off';

export type ExpenseCategory =
  | 'Food & Beverage'
  | 'Labor'
  | 'Utilities'
  | 'Rent'
  | 'Equipment'
  | 'Marketing'
  | 'Maintenance'
  | 'Supplies';

export interface UserPublic {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  phone: string;
  createdAt: string;
  isDemo?: boolean;
}

export interface UserRecord extends UserPublic {
  passwordHash: string;
  passwordSalt: string;
}

export interface BusinessHour {
  day: string;
  open: string;
  close: string;
  closed: boolean;
}

export interface RestaurantSettings {
  id: string;
  name: string;
  tagline: string;
  cuisine: string;
  address: string;
  city: string;
  phone: string;
  email: string;
  website: string;
  timezone: string;
  currency: string;
  currencySymbol: string;
  taxRate: number;
  serviceChargeRate: number;
  targetFoodCostPct: number;
  receiptFooter: string;
  serviceModes: {
    dineIn: boolean;
    takeout: boolean;
    privateDining: boolean;
  };
  businessHours: BusinessHour[];
  permissions: Record<UserRole, string[]>;
  updatedAt: string;
}

export interface MenuCategory {
  id: string;
  name: string;
  description: string;
  sortOrder: number;
  active: boolean;
}

export interface MenuItem {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  price: number;
  station: KitchenStation;
  prepMinutes: number;
  dietaryTags: string[];
  available: boolean;
  imageUrl?: string;
  accentTone: 'aubergine' | 'burnt' | 'olive' | 'cream';
  createdAt: string;
}

export interface RestaurantTable {
  id: string;
  number: string;
  section: TableSection;
  capacity: number;
  status: TableStatus;
  currentOrderId: string | null;
  currentReservationId: string | null;
  notes: string;
}

export interface Reservation {
  id: string;
  guestName: string;
  guestPhone: string;
  guestEmail: string;
  date: string;
  time: string;
  partySize: number;
  tableId: string | null;
  status: ReservationStatus;
  notes: string;
  createdAt: string;
}

export interface OrderItem {
  id: string;
  menuItemId: string;
  name: string;
  unitPrice: number;
  quantity: number;
  station: KitchenStation;
  notes: string;
  completed?: boolean;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  type: OrderType;
  tableId: string | null;
  tableNumber: string | null;
  guestName: string;
  serverName: string;
  items: OrderItem[];
  subtotal: number;
  taxRate: number;
  taxAmount: number;
  serviceChargeRate: number;
  serviceChargeAmount: number;
  total: number;
  status: OrderStatus;
  priority: TicketPriority;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod | null;
  paidAt: string | null;
  inventoryDeducted: boolean;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface KitchenTicketItem {
  orderItemId: string;
  menuItemId: string;
  name: string;
  quantity: number;
  station: KitchenStation;
  notes: string;
  completed: boolean;
}

export interface KitchenTicket {
  id: string;
  orderId: string;
  orderNumber: string;
  tableLabel: string;
  type: OrderType;
  priority: TicketPriority;
  status: TicketStatus;
  items: KitchenTicketItem[];
  createdAt: string;
  updatedAt: string;
}

export interface Ingredient {
  id: string;
  sku: string;
  name: string;
  category: string;
  quantity: number;
  unit: 'kg' | 'g' | 'L' | 'ml' | 'pcs' | 'bunch';
  reorderThreshold: number;
  unitCost: number;
  supplierId: string | null;
  lastUpdated: string;
}

export interface RecipeLine {
  ingredientId: string;
  quantity: number;
}

export interface Recipe {
  id: string;
  menuItemId: string;
  lines: RecipeLine[];
  yieldServings: number;
  notes: string;
  updatedAt: string;
}

export interface SupplierOrderItem {
  ingredientId: string;
  ingredientName: string;
  quantity: number;
  unit: string;
  unitCost: number;
}

export interface SupplierPurchaseOrder {
  id: string;
  poNumber: string;
  orderDate: string;
  expectedDate: string;
  status: PurchaseOrderStatus;
  items: SupplierOrderItem[];
  totalAmount: number;
  receivedAt: string | null;
}

export interface Supplier {
  id: string;
  name: string;
  contactName: string;
  phone: string;
  email: string;
  category: string;
  leadTimeDays: number;
  paymentTerms: string;
  address: string;
  notes: string;
  purchaseOrders: SupplierPurchaseOrder[];
}

export interface AttendanceRecord {
  date: string;
  status: AttendanceStatus;
  clockIn: string | null;
  clockOut: string | null;
}

export interface StaffMember {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  jobTitle: string;
  hourlyRate: number;
  hireDate: string;
  active: boolean;
  attendance: AttendanceRecord[];
}

export interface ShiftRecord {
  id: string;
  staffId: string;
  date: string;
  startTime: string;
  endTime: string;
  station: string;
  notes: string;
}

export interface ExpenseRecord {
  id: string;
  date: string;
  category: ExpenseCategory;
  vendor: string;
  description: string;
  amount: number;
  paymentMethod: string;
  status: 'paid_simulated' | 'pending';
  notes: string;
  createdAt: string;
}

export interface BackupEntry {
  filename: string;
  createdAt: string;
  sizeBytes: number;
}

export interface WorkspaceBootstrap {
  user: UserPublic;
  settings: RestaurantSettings;
  categories: MenuCategory[];
  menuItems: MenuItem[];
  tables: RestaurantTable[];
  reservations: Reservation[];
  orders: OrderRecord[];
  kitchenTickets: KitchenTicket[];
  ingredients: Ingredient[];
  recipes: Recipe[];
  suppliers: Supplier[];
  staff: StaffMember[];
  shifts: ShiftRecord[];
  expenses: ExpenseRecord[];
  backups: BackupEntry[];
}

export type ModuleId =
  | 'dashboard'
  | 'orders'
  | 'kitchen'
  | 'tables'
  | 'reservations'
  | 'menu'
  | 'recipes'
  | 'inventory'
  | 'suppliers'
  | 'staff'
  | 'shifts'
  | 'expenses'
  | 'reports'
  | 'profile'
  | 'settings';
