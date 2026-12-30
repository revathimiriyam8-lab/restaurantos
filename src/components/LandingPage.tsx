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
    body: 'Add seating sections, dishes, suppliers, and ingredient yields once. Food cost percentages and gross margins calculate automatically.',
  },
  {
    step: '02',
    title: 'Run floor and kitchen service together',
    body: 'Assign reservations to open tables, fire orders straight to the kitchen display, and check off plates while stock deducts from recipe quantities.',
  },
  {
    step: '03',
    title: 'Review shift labor and daily reports',
    body: 'Record simulated payments to close orders into history, track expenses, export clean CSV sheets, and print end of night summaries.',
  },
];

const FAQS = [
  {
    q: 'Are orders and payments processed with real money?',
    a: 'No. Every order, invoice, and payment record inside RestaurantOS is a simulated local record saved for operational workflows and training. No external payment processor is connected.',
  },
  {
    q: 'Where is restaurant data stored?',
    a: 'All operational records live in separate local JSON files for users, settings, categories, menu items, tables, reservations, orders, kitchen tickets, ingredients, recipes, suppliers, staff, shifts, and expenses.',
  },
  {
    q: 'How does inventory stay in sync during service?',
    a: 'When an order enters the kitchen, RestaurantOS reads the linked recipe for each menu item and deducts the exact ingredient amounts once. Items at or below their reorder threshold surface in inventory alerts.',
  },
  {
    q: 'Do kitchen status updates change front of house orders?',
    a: 'Yes. Advancing a ticket from New to Preparing, Ready, or Completed updates the linked order status automatically so servers know when to run plates.',
  },
  {
    q: 'Can staff see different navigation options by role?',
    a: 'Yes. Owner, Manager, Kitchen Staff, and Service Staff accounts each receive focused navigation matching their daily responsibilities. Owners can also adjust permissions in Settings.',
  },
  {
    q: 'How do reservations link to tables?',
    a: 'Any reservation can be assigned to an available table from the Reservation Manager. Assigning updates the table status to Reserved or Seated and releases it when the party finishes.',
  },
  {
    q: 'Can I export reports for accounting or team briefings?',
    a: 'Yes. Reports offer a clean printable view and one click CSV exports for Orders, Inventory, Expenses, and Menu items, plus downloadable JSON snapshots inside Settings.',
  },
  {
    q: 'Is an internet connection or paid API key required?',
    a: 'No external databases, AI services, or API keys are required for daily operation. Authentication uses salted password hashing inside the local server.',
  },
];

function TaglineReveal() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [litCount, setLitCount] = useState(0);

  useEffect(() => {
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setLitCount(TAGLINE_WORDS.length);
      return;
    }

    let rafId = 0;
    const updateProgress = () => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const start = vh * 0.88;
      const end = vh * 0.28;
      const ratio = Math.min(1, Math.max(0, (start - rect.top) / Math.max(1, start - end)));
      setLitCount(Math.round(ratio * TAGLINE_WORDS.length));
    };

    const onScroll = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(updateProgress);
    };

    updateProgress();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <section
      ref={containerRef}
      aria-label="Platform vision statement"
      className="py-24 px-6 max-w-5xl mx-auto"
    >
      <p className="heading-2 max-w-3xl leading-tight">
        {TAGLINE_WORDS.map((word, idx) => (
          <span
            key={`${word}-${idx}`}
            className="inline-block mr-[0.28em] transition-opacity duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{
              opacity: idx < litCount ? 1 : 0.26,
              color: '#241b20',
            }}
          >
            {word}
          </span>
        ))}
      </p>
    </section>
  );
}

export function LandingPage({
  onEnterAuth,
}: {
  onEnterAuth: (mode: 'login' | 'register' | 'demo') => void;
}) {
  const [preview, setPreview] = useState<PreviewStats | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | null>(null);

  useEffect(() => {
    fetch('/api/public/preview')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setPreview(data as PreviewStats);
      })
      .catch(() => {});
  }, []);

  return (
    <div className="min-h-screen bg-[#f3ede3] text-[#241b20]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:bg-[#45343e] focus:text-[#fcfaf7]"
      >
        Skip to content
      </a>
