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

      {/* Floating 3-zone top bar */}
      <div className="sticky top-0 z-40 pt-4 px-4 flex justify-center pointer-events-none">
        <header className="pointer-events-auto flex items-center justify-between gap-8 px-5 py-2.5 rounded-2xl border border-[#ddd3c3] bg-[#fcfaf7]/88 backdrop-blur-md shadow-xs max-w-4xl w-full">
          <a
            href="#top"
            className="text-lg font-bold tracking-tight text-[#45343e] whitespace-nowrap shrink-0"
          >
            RestaurantOS
          </a>

          <nav aria-label="Primary" className="hidden md:flex items-center gap-6">
            <a href="#preview" className="body-5 text-[#53424c] hover:text-[#241b20] transition-colors whitespace-nowrap shrink-0">
              Preview
            </a>
            <a href="#modules" className="body-5 text-[#53424c] hover:text-[#241b20] transition-colors whitespace-nowrap shrink-0">
              Modules
            </a>
            <a href="#workflow" className="body-5 text-[#53424c] hover:text-[#241b20] transition-colors whitespace-nowrap shrink-0">
              Workflow
            </a>
            <a href="#faq" className="body-5 text-[#53424c] hover:text-[#241b20] transition-colors whitespace-nowrap shrink-0">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <PrimaryButton onClick={() => onEnterAuth('demo')} variant="primary" className="hidden sm:inline-flex">
              Open workspace
            </PrimaryButton>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={menuOpen}
              className="md:hidden p-2 rounded-lg text-[#45343e] hover:bg-[#ebe3d6] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer"
            >
              {menuOpen ? <X className="w-5 h-5" strokeWidth={1.75} /> : <Menu className="w-5 h-5" strokeWidth={1.75} />}
            </button>
          </div>
        </header>
      </div>

      {/* Full height mobile menu */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 md:hidden bg-[#f3ede3]/96 backdrop-blur-lg flex flex-col justify-between p-6">
          <div className="flex items-center justify-between">
            <span className="text-lg font-bold tracking-tight text-[#45343e]">RestaurantOS</span>
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              aria-label="Close navigation menu"
              className="p-2 rounded-lg text-[#45343e] hover:bg-[#ebe3d6] cursor-pointer"
            >
              <X className="w-6 h-6" strokeWidth={1.75} />
            </button>
          </div>
          <nav className="flex flex-col gap-5">
            {[
              { href: '#preview', label: 'Product preview' },
              { href: '#modules', label: 'Operations modules' },
              { href: '#workflow', label: 'How service runs' },
              { href: '#faq', label: 'Common questions' },
            ].map((item, idx) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className="heading-4 text-[#241b20] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                style={{ transitionDelay: `${Math.min(idx * 60, 240)}ms` }}
              >
                {item.label}
              </a>
            ))}
          </nav>
          <div className="flex flex-col gap-3">
            <PrimaryButton onClick={() => { setMenuOpen(false); onEnterAuth('demo'); }} variant="primary" className="w-full py-3">
              Open workspace
            </PrimaryButton>
            <PrimaryButton onClick={() => { setMenuOpen(false); onEnterAuth('login'); }} variant="secondary" className="w-full py-3">
              Sign in with account
            </PrimaryButton>
          </div>
        </div>
      )}

      <main id="main-content">
        {/* Hero */}
        <section id="top" className="pt-16 pb-16 px-6 max-w-6xl mx-auto">
          <div className="max-w-[680px]">
            <h1 className="heading-1 hero-text-gradient">
              Run service clearly
              <br />
              Shape every table
            </h1>
            <p className="body-3 text-[#53424c] mt-6 max-w-[600px]">
              RestaurantOS brings menus, floor tables, reservations, kitchen tickets, recipe costing, stock alerts, shifts, and financial summaries into one calm platform built for hospitality teams.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <PrimaryButton onClick={() => onEnterAuth('demo')} variant="accent" className="px-5 py-3 button-md">
                Open demo workspace
                <ArrowRight className="w-4 h-4" strokeWidth={2} />
              </PrimaryButton>
              <button
                type="button"
                onClick={() => onEnterAuth('register')}
                className="body-4 text-[#45343e] hover:text-[#a4512d] underline underline-offset-4 transition-colors cursor-pointer"
              >
                Create local staff account
              </button>
            </div>
            <p className="caption-2 text-[#6d5b65] mt-5">
              Preloaded with Alder & Fig Kitchen demonstration records · Local JSON storage · No payment card or API key required
            </p>
          </div>

          {/* Product Interface Preview */}
          <div id="preview" className="mt-12 rounded-2xl border border-[#ddd3c3] bg-[#fcfaf7] overflow-hidden shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-[#e8dfd1] bg-[#f8f4ee]">
              <div className="flex items-center gap-3 text-sm">
                <span className="font-semibold text-[#45343e]">
                  {preview?.restaurantName ?? 'Alder & Fig Kitchen'}
                </span>
                <span className="text-[#8a7982]" aria-hidden="true">·</span>
                <span className="caption-2 text-[#6d5b65]">Evening service snapshot (simulated local data)</span>
              </div>
              <button
                type="button"
                onClick={() => onEnterAuth('demo')}
                className="caption-3 text-[#8f4323] hover:text-[#45343e] transition-colors cursor-pointer whitespace-nowrap"
              >
                Launch interactive view →
              </button>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-[#e8dfd1]">
              <div className="p-6">
                <p className="caption-4 text-[#6d5b65]">Simulated settled sales</p>
                <p className="heading-4 text-[#241b20] tabular-nums mt-2">
                  {preview ? formatCurrency(preview.simulatedRevenue, preview.currencySymbol) : '$531.69'}
                </p>
                <p className="caption-5 text-[#4a5038] mt-1">From completed local orders</p>
              </div>
              <div className="p-6">
                <p className="caption-4 text-[#6d5b65]">Dining room occupancy</p>
                <p className="heading-4 text-[#241b20] tabular-nums mt-2">
                  {preview ? `${preview.tablesOccupied} / ${preview.totalTables}` : '3 / 10'}
                </p>
                <p className="caption-5 text-[#6d5b65] mt-1">Tables currently seated</p>
              </div>
              <div className="p-6">
                <p className="caption-4 text-[#6d5b65]">Active kitchen tickets</p>
                <p className="heading-4 text-[#241b20] tabular-nums mt-2">
                  {preview?.openTickets ?? 3}
                </p>
                <p className="caption-5 text-[#8f4323] mt-1">{preview?.activeOrders ?? 3} open service orders</p>
              </div>
              <div className="p-6">
                <p className="caption-4 text-[#6d5b65]">Inventory threshold alerts</p>
                <p className="heading-4 text-[#241b20] tabular-nums mt-2">
                  {preview?.lowStockAlerts ?? 4}
                </p>
                <p className="caption-5 text-[#86520e] mt-1">Items ready for reorder</p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 border-t border-[#e8dfd1]">
              <div className="lg:col-span-7 p-6 bg-[#fcfaf7]">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="title-3 text-[#241b20]">Dining floor at a glance</h3>
                  <span className="caption-5 text-[#6d5b65]">Main Dining · Patio · Bar</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { code: 'T1', cap: '2 seats', state: 'Seated', tone: 'bg-[#45343e] text-[#fcfaf7] border-[#45343e]' },
                    { code: 'T2', cap: '4 seats', state: 'Seated', tone: 'bg-[#45343e] text-[#fcfaf7] border-[#45343e]' },
                    { code: 'T3', cap: '4 seats', state: 'Available', tone: 'bg-[#eef0e6] text-[#4a5038] border-[#d7dbc8]' },
                    { code: 'T4', cap: '6 seats', state: 'Reserved 19:45', tone: 'bg-[#f8ebe4] text-[#8f4323] border-[#efd3c5]' },
                    { code: 'T5', cap: '2 seats', state: 'Clearing', tone: 'bg-[#fbf1e0] text-[#86520e] border-[#e8d2ac]' },
                    { code: 'P1', cap: '4 seats', state: 'Available', tone: 'bg-[#eef0e6] text-[#4a5038] border-[#d7dbc8]' },
                    { code: 'P2', cap: '4 seats', state: 'Reserved 20:15', tone: 'bg-[#f8ebe4] text-[#8f4323] border-[#efd3c5]' },
                    { code: 'B1', cap: '2 seats', state: 'Order ready', tone: 'bg-[#45343e] text-[#fcfaf7] border-[#45343e]' },
                  ].map((tbl) => (
                    <div key={tbl.code} className={`rounded-xl border p-3 ${tbl.tone}`}>
                      <div className="flex items-center justify-between">
                        <span className="body-4 tabular-nums">{tbl.code}</span>
                        <span className="caption-5 opacity-80">{tbl.cap}</span>
                      </div>
                      <p className="caption-4 mt-2">{tbl.state}</p>
                    </div>
                  ))}
                </div>
              </div>
              <div className="lg:col-span-5 p-6 bg-[#241b20] text-[#f8f4ee]">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="title-3 text-[#f8f4ee]">Kitchen pass display</h3>
                  <span className="caption-5 text-[#c8bcc2]">Hot Line · Cold · Pastry</span>
                </div>
                <div className="space-y-3">
                  {[
                    { ticket: 'ROS-1042', table: 'Table T2', priority: 'Rush', items: '2 Ember Roasted Leeks, 2 Pacific Halibut, 1 Cauliflower Steak' },
                    { ticket: 'ROS-1041', table: 'Table T1', priority: 'Preparing', items: '1 Seared Duck Breast, 1 Chanterelle Agnolotti' },
                    { ticket: 'ROS-1043', table: 'Table B1', priority: 'Ready to run', items: '1 Burnt Honey Custard Tart (hold cleared)' },
                  ].map((t) => (
                    <div key={t.ticket} className="rounded-lg border border-[#4a3a43] bg-[#2f232a] p-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold tabular-nums text-[#fcfaf7]">{t.ticket} · {t.table}</span>
                        <span className={t.priority === 'Rush' ? 'text-[#f2a684] font-semibold' : t.priority === 'Ready to run' ? 'text-[#b7c296] font-semibold' : 'text-[#c8bcc2]'}>
                          {t.priority}
                        </span>
                      </div>
                      <p className="caption-4 text-[#d6ccd1] mt-1.5">{t.items}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Benefits (asymmetric layout) */}
        <section className="py-16 px-6 max-w-6xl mx-auto">
          <RevealBlock>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <div className="lg:col-span-7 rounded-2xl border border-[#ddd3c3] bg-[#fcfaf7] p-8 flex flex-col justify-between">
                <div>
                  <h2 className="heading-3 text-[#241b20]">Every order updates the room and pantry together</h2>
                  <p className="body-3 text-[#53424c] mt-4 max-w-xl">
                    Instead of disconnected spreadsheets, placing a single order checks real menu prices, calculates tax and service charge, sends a ticket to the kitchen pass, marks the table occupied, and deducts recipe ingredients once.
                  </p>
                </div>
                <div className="mt-8 pt-6 border-t border-[#e8dfd1] grid grid-cols-3 gap-4">
                  <div>
                    <p className="heading-5 text-[#45343e] tabular-nums">15</p>
                    <p className="caption-2 text-[#6d5b65] mt-1">Integrated modules</p>
                  </div>
                  <div>
                    <p className="heading-5 text-[#45343e] tabular-nums">14</p>
                    <p className="caption-2 text-[#6d5b65] mt-1">Structured JSON stores</p>
                  </div>
                  <div>
                    <p className="heading-5 text-[#45343e] tabular-nums">4</p>
                    <p className="caption-2 text-[#6d5b65] mt-1">Role focused views</p>
                  </div>
                </div>
              </div>
              <div className="lg:col-span-5 flex flex-col gap-6">
                <div className="rounded-2xl border border-[#ddd3c3] bg-[#fcfaf7] p-6 flex-1">
                  <h3 className="title-1 text-[#241b20]">Live recipe costing</h3>
                  <p className="body-6 text-[#53424c] mt-2">
                    Link every menu dish to stocked ingredients and see plate cost, gross margin, and food cost percentage before printing the evening menu.
                  </p>
                </div>
                <div className="rounded-2xl border border-[#4a3a43] bg-[#45343e] text-[#f8f4ee] p-6 flex-1">
                  <h3 className="title-1 text-[#fcfaf7]">Role based clarity during rush</h3>
                  <p className="body-6 text-[#dfd6da] mt-2">
                    Servers focus on floor turns and orders. Chefs see the high contrast kitchen display and prep inventory. Owners review margins, payroll hours, and expenses.
                  </p>
                </div>
              </div>
            </div>
          </RevealBlock>
        </section>

        {/* Mandatory word by word tagline reveal */}
        <TaglineReveal />

        {/* All 15 modules grouped cleanly */}
        <section id="modules" className="py-16 px-6 max-w-6xl mx-auto">
          <RevealBlock>
            <div className="max-w-xl mb-10">
              <h2 className="heading-3 text-[#241b20]">Complete operations in three calm chapters</h2>
              <p className="body-3 text-[#53424c] mt-3">
                Built as one connected application where every form, filter, export, and status transition reads from the same live local records.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {MODULE_GROUPS.map((group) => (
                <div key={group.title} className="rounded-2xl border border-[#ddd3c3] bg-[#fcfaf7] p-6 flex flex-col">
                  <span className="caption-3 text-[#8f4323] tabular-nums">{group.number}</span>
                  <h3 className="heading-6 text-[#241b20] mt-2">{group.title}</h3>
                  <p className="body-6 text-[#53424c] mt-2">{group.description}</p>
                  <ul className="mt-6 pt-5 border-t border-[#e8dfd1] space-y-2.5 flex-1">
                    {group.modules.map((mod) => (
                      <li key={mod} className="body-5 text-[#45343e] flex items-center justify-between">
                        <span>{mod}</span>
                        <span className="text-[#a5929d]" aria-hidden="true">→</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </RevealBlock>
        </section>

        {/* How it works */}
        <section id="workflow" className="py-16 px-6 max-w-6xl mx-auto">
          <RevealBlock>
            <div className="rounded-2xl border border-[#ddd3c3] bg-[#fcfaf7] p-8 md:p-10">
              <h2 className="heading-3 text-[#241b20] max-w-lg">How a service evening moves through RestaurantOS</h2>
              <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-8 divide-y md:divide-y-0 md:divide-x divide-[#e8dfd1]">
                {WORKFLOW_STEPS.map((item, idx) => (
                  <div key={item.step} className={idx > 0 ? 'pt-6 md:pt-0 md:pl-8' : ''}>
                    <span className="heading-4 text-[#c46b43] tabular-nums">{item.step}</span>
                    <h3 className="title-1 text-[#241b20] mt-3">{item.title}</h3>
                    <p className="body-6 text-[#53424c] mt-2">{item.body}</p>
                  </div>
                ))}
              </div>
            </div>
          </RevealBlock>
        </section>

        {/* FAQ */}
        <section id="faq" className="py-16 px-6 max-w-4xl mx-auto">
          <RevealBlock>
            <h2 className="heading-3 text-[#241b20] mb-8">Frequently asked questions</h2>
            <div className="divide-y divide-[#ddd3c3] border-y border-[#ddd3c3]">
              {FAQS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={item.q}>
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="w-full py-5 flex items-center justify-between gap-6 text-left cursor-pointer"
                    >
                      <span className="title-3 text-[#241b20]">{item.q}</span>
                      <ChevronDown
                        className={`w-5 h-5 shrink-0 text-[#6d5b65] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                          isOpen ? 'rotate-180 text-[#a4512d]' : ''
                        }`}
                        strokeWidth={1.75}
                      />
                    </button>
                    {isOpen && (
                      <p className="body-6 text-[#53424c] pb-5 max-w-2xl">{item.a}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </RevealBlock>
        </section>

        {/* Final CTA */}
        <section className="py-20 px-6 max-w-6xl mx-auto">
          <RevealBlock>
            <div className="rounded-2xl bg-[#45343e] text-[#f8f4ee] px-8 py-14 md:px-14 flex flex-col md:flex-row md:items-center justify-between gap-8">
              <div className="max-w-xl">
                <h2 className="heading-3 text-[#fcfaf7]">Open tonight’s service floor</h2>
                <p className="body-3 text-[#dfd6da] mt-3">
                  Explore every workflow immediately with a preloaded demonstration role, or register your own team account stored locally.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
                <PrimaryButton onClick={() => onEnterAuth('demo')} variant="accent" className="px-5 py-3 button-md">
                  Open demo workspace
                </PrimaryButton>
                <button
                  type="button"
                  onClick={() => onEnterAuth('login')}
                  className="px-5 py-3 rounded-lg border border-[#7c6472] text-[#f8f4ee] button-md hover:bg-[#594450] transition-colors cursor-pointer"
                >
                  Sign in
                </button>
              </div>
            </div>
          </RevealBlock>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-[#ddd3c3] py-10 px-6 max-w-6xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <p className="body-4 text-[#45343e]">RestaurantOS</p>
          <p className="caption-5 text-[#6d5b65] mt-0.5">
            Run Service. Shape Experience. Orders and payments are simulated local records.
          </p>
        </div>
        <div className="flex items-center gap-6 caption-4 text-[#53424c]">
          <button type="button" onClick={() => setLegalModal('privacy')} className="hover:text-[#241b20] cursor-pointer">
            Privacy notice
          </button>
          <button type="button" onClick={() => setLegalModal('terms')} className="hover:text-[#241b20] cursor-pointer">
            Usage terms
          </button>
          <button type="button" onClick={() => onEnterAuth('demo')} className="hover:text-[#241b20] cursor-pointer">
            Workspace
          </button>
        </div>
      </footer>

      <Modal
        open={legalModal !== null}
        title={legalModal === 'privacy' ? 'Privacy notice' : 'Usage terms'}
        onClose={() => setLegalModal(null)}
      >
        <p className="body-6 text-[#53424c] leading-relaxed">
          {legalModal === 'privacy'
            ? 'RestaurantOS stores restaurant configuration, menus, tables, reservations, orders, inventory, staff rosters, and expenses inside local JSON files on the running server. Passwords for registered accounts are salted and hashed using scrypt. No third party analytics or payment processors receive your data.'
            : 'RestaurantOS is provided with simulated restaurant operations records for planning, workflow demonstration, and training. All order settlements, invoices, and purchase order payments are simulated local records and do not move real funds.'}
        </p>
      </Modal>
    </div>
  );
}
