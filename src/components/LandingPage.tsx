import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  Menu,
  X,
} from 'lucide-react';
import { formatCurrency } from '../lib/api';
import { Modal, PrimaryButton, RevealBlock } from './ui';

interface PreviewStats {
  restaurantName: string;
  currencySymbol: string;
  simulatedRevenue: number;
  activeOrders: number;
  tablesOccupied: number;
  totalTables: number;
  upcomingReservations: number;
  openTickets: number;
  lowStockAlerts: number;
}

const TAGLINE_WORDS =
  'One calm workspace connecting every table in the dining room with every flame on the line and every dollar in the ledger'.split(' ');

const MODULE_GROUPS = [
  {
    number: '01.',
    title: 'Dining room and guest flow',
    description: 'Move guests from booking to cleared table without paper tickets or double seating.',
    modules: [
      'Operations Dashboard',
      'Table Management',
      'Reservation Manager',
      'Order Management',
      'Restaurant Profile',
    ],
  },
  {
    number: '02.',
    title: 'Kitchen pass and pantry control',
    description: 'Sync tickets live with inventory quantities drawn directly from plated recipes.',
    modules: [
      'Kitchen Display',
      'Menu Studio',
      'Ingredient Inventory',
      'Recipe Costing',
      'Supplier Management',
    ],
  },
  {
    number: '03.',
    title: 'Team schedules and daily finance',
    description: 'Track hours, operational expenses, taxes, and role access inside local records.',
    modules: [
      'Staff Management',
      'Shift Planner',
      'Expense Management',
      'Reports and Analytics',
      'Settings and Backups',
    ],
  },
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Configure rooms, menu, and recipes',
