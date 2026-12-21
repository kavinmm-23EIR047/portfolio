import React, { useState } from "react";
import { motion as Motion } from "framer-motion";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Check,
  ExternalLink,
  Keyboard,
  Layers,
  Package,
  Plus,
  Receipt,
  Search,
  Sparkles,
  Tag,
  WifiOff,
} from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";
import { SMOOTH_EASE, SCROLL_VIEWPORT, revealUp, revealScale } from "../utils/motionPresets";

const OLAIBOOKS_URL = (import.meta.env.VITE_OLAIBOOKS_URL || "https://olaibooks.akwebflairtechnologies.in").trim();

const shortcuts = [
  { key: "F1", label: "Search items" },
  { key: "F2", label: "New bill" },
  { key: "F3", label: "Hold" },
  { key: "F4", label: "KOT & hold" },
  { key: "F8", label: "Split pay" },
  { key: "F9", label: "Save bill" },
];

const sampleCatalog = [
  { id: "brownie", name: "Brownie", category: "General", price: 250, stock: 49 },
  { id: "coffee", name: "Filter Coffee", category: "Beverages", price: 60, stock: 120 },
  { id: "giftbox", name: "Assorted Box", category: "General", price: 480, stock: 18 },
];

const highlights = [
  {
    icon: WifiOff,
    title: "Fast Offline Checkout",
    copy: "Every sale saves safely on your device even when internet drops, syncing seamlessly once back online.",
  },
  {
    icon: Keyboard,
    title: "Keyboard-First Billing",
    copy: "Built-in F1–F10 shortcuts let billing counters search items, hold orders, split pay, and save bills in seconds.",
  },
  {
    icon: Package,
    title: "Real-Time Stock Tracking",
    copy: "Search products by name or code, organize categories, and monitor live stock counts on every checkout.",
  },
  {
    icon: Receipt,
    title: "KOT, Hold & Split Pay",
    copy: "Pause active bills, send kitchen order tickets, and accept split payments without slowing down the counter.",
  },
];

const OlaibooksShowcase = ({ headingAs = "h2", compact = false }) => {
  const Heading = headingAs;
  const [selectedCategory, setSelectedCategory] = useState("All items");
  const [searchTerm, setSearchTerm] = useState("");
  const [billItems, setBillItems] = useState([{ id: "brownie", name: "Brownie", price: 250, qty: 1 }]);
  const [billSaved, setBillSaved] = useState(false);

  const visibleItems = sampleCatalog.filter((item) => {
    const matchesCategory = selectedCategory === "All items" || item.category === selectedCategory;
    const matchesSearch =
      !searchTerm.trim() || item.name.toLowerCase().includes(searchTerm.trim().toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const handleAddItem = (item) => {
    setBillSaved(false);
    setBillItems((prev) => {
      const existing = prev.find((entry) => entry.id === item.id);
      if (existing) {
        return prev.map((entry) => (entry.id === item.id ? { ...entry, qty: entry.qty + 1 } : entry));
      }
      return [...prev, { id: item.id, name: item.name, price: item.price, qty: 1 }];
    });
  };

  const handleSaveBill = () => {
    if (billItems.length === 0) return;
    setBillSaved(true);
    setTimeout(() => setBillSaved(false), 2400);
  };

  const billTotal = billItems.reduce((sum, item) => sum + item.price * item.qty, 0);
  const totalCount = billItems.reduce((sum, item) => sum + item.qty, 0);

  return (
    <section
      id="olaibooks"
      className="py-14 sm:py-20 px-4 sm:px-6 md:px-10 lg:px-16 bg-[#F8FAFC] relative overflow-hidden border-b border-[#E2E8F0]"
    >
      {/* Subtle Silver Dot Matrix */}
      <div
        className="absolute inset-0 z-0 opacity-[0.04] pointer-events-none"
        style={{
          backgroundImage: "radial-gradient(#0A4FE0 1.5px, transparent 1.5px)",
          backgroundSize: "28px 28px",
        }}
      />

      <div className="max-w-[1520px] mx-auto relative z-10">
        {/* Top Section Header */}
        <Motion.div {...revealUp(0, 20)} className="text-center max-w-3xl mx-auto mb-10 sm:mb-14">
          <div className="inline-flex items-center gap-2 bg-white text-[#0A4FE0] text-xs font-semibold px-4 sm:px-5 py-2 rounded-full tracking-widest mb-4 uppercase shadow-sm border border-[#E2E8F0]">
            <span className="w-2 h-2 rounded-full bg-[#0A4FE0] animate-pulse" />
            OUR FLAGSHIP PRODUCT • OLAIBOOKS
          </div>

          <Heading className="text-3xl sm:text-5xl font-normal text-[#0F172A] leading-[1.12] tracking-[-0.03em]">
            Olaibooks — <span className="text-[#0A4FE0]">Fast Offline Billing &amp; POS</span>
          </Heading>

          <p className="mt-3 text-[#64748B] text-sm sm:text-lg font-normal max-w-2xl mx-auto leading-relaxed">
            Built by AK WebFlair Technologies for retail counters, cafes, bakeries, and growing stores—create bills in seconds, manage stock, and keep selling even offline.
          </p>
        </Motion.div>

        {/* Main Showcase Card */}
        <Motion.div
          {...revealScale(0.08, 0.97)}
          className="bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-8 lg:p-10 shadow-[0_20px_50px_-15px_rgba(15,23,42,0.08)] border border-[#E2E8F0] grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
        >
          {/* LEFT: Product Details & Action Links */}
          <div className="lg:col-span-5 flex flex-col justify-between space-y-6">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-[8px] text-[11px] font-medium bg-[#EFF6FF] text-[#0A4FE0] border border-[#BFDBFE] mb-4">
                <Sparkles size={13} /> Offline-First POS &amp; Billing SaaS
              </div>

              <h3 className="text-2xl sm:text-3xl font-normal text-[#0F172A] tracking-[-0.03em] leading-snug">
                Built for speed at the billing counter.
              </h3>

              <p className="mt-3 text-sm sm:text-base text-[#64748B] font-normal leading-relaxed">
                Every sale is saved safely on the device with zero internet dependency, complete with keyboard shortcuts, KOT &amp; hold, split payments, and live inventory counts.
              </p>

              {/* 4 Key Highlights */}
              <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
                {highlights.map((item, idx) => {
                  const Icon = item.icon;
                  return (
                    <Motion.div
                      key={item.title}
                      initial={{ opacity: 0, y: 10 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={SCROLL_VIEWPORT}
                      transition={{ duration: 0.4, delay: idx * 0.06, ease: SMOOTH_EASE }}
                      className="flex items-start gap-3 p-3 rounded-[12px] bg-[#F8FAFC] border border-[#E2E8F0]/90"
                    >
                      <span className="w-8 h-8 rounded-[8px] bg-[#EFF6FF] text-[#0A4FE0] flex items-center justify-center flex-shrink-0 mt-0.5">
                        <Icon size={15} />
                      </span>
                      <div className="min-w-0">
                        <h4 className="text-xs sm:text-sm font-semibold text-[#0F172A] leading-snug">
                          {item.title}
                        </h4>
                        <p className="text-[11px] sm:text-xs text-[#64748B] font-normal leading-relaxed mt-0.5">
                          {item.copy}
                        </p>
                      </div>
                    </Motion.div>
                  );
                })}
              </div>
            </div>

            {/* Action Links */}
            <div className="pt-2 flex flex-wrap items-center gap-2.5 sm:gap-3">
              {OLAIBOOKS_URL ? (
                <a
                  href={OLAIBOOKS_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-sharp inline-flex items-center justify-center gap-2 bg-[#0A4FE0] hover:bg-[#0639A8] text-white font-semibold text-xs sm:text-sm px-5 py-3 rounded-[10px] shadow-md cursor-pointer"
                >
                  <span>Open Olaibooks</span>
                  <ExternalLink size={14} />
                </a>
              ) : (
                <Link
                  to="/support"
                  className="btn-sharp inline-flex items-center justify-center gap-2 bg-[#0A4FE0] hover:bg-[#0639A8] text-white font-semibold text-xs sm:text-sm px-5 py-3 rounded-[10px] shadow-md group"
                >
                  <span>Request Live Demo</span>
                  <ArrowRight size={14} className="transition-transform duration-200 group-hover:translate-x-0.5" />
                </Link>
              )}

              <a
                href="https://wa.me/919600732162?text=Hi%20AK%20WebFlair%20Technologies%2C%20I%20would%20like%20a%20live%20demo%20and%20pricing%20for%20Olaibooks."
                target="_blank"
                rel="noopener noreferrer"
                className="btn-sharp inline-flex items-center justify-center gap-2 bg-[#25D366] hover:bg-[#20ba5a] text-white font-semibold text-xs sm:text-sm px-4 sm:px-5 py-3 rounded-[10px] shadow-sm"
              >
                <FaWhatsapp size={15} />
                <span>WhatsApp for Access</span>
              </a>

              {compact && (
                <Link
                  to="/products#olaibooks"
                  className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#0A4FE0] hover:underline px-2 py-2"
                >
                  <span>Product Details</span>
                  <ArrowRight size={14} />
                </Link>
              )}
            </div>
          </div>

          {/* RIGHT: Interactive Olaibooks Live POS Simulation */}
          <div className="lg:col-span-7 min-w-0 bg-[#F8FAFC] rounded-2xl p-4 sm:p-6 border border-[#E2E8F0] shadow-inner select-none">
            {/* POS Header */}
            <div className="mb-4">
              <div className="inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-[#0A4FE0]">
                <Sparkles size={13} />
                <span>FAST OFFLINE CHECKOUT</span>
              </div>
              <h4 className="mt-1 text-2xl sm:text-3xl font-normal tracking-[-0.03em] text-[#0F172A]">
                Let&apos;s make a bill<span className="text-[#0A4FE0]">.</span>
              </h4>
              <p className="mt-1 text-xs sm:text-sm font-normal text-[#64748B]">
                Every sale is saved safely on this device, even without internet.
              </p>
            </div>

            {/* Keyboard Shortcuts Strip */}
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-4 pb-3 border-b border-[#E2E8F0]">
              {shortcuts.map((sc) => (
                <button
                  key={sc.key}
                  type="button"
                  onClick={sc.key === "F9" ? handleSaveBill : sc.key === "F2" ? () => setBillItems([]) : undefined}
                  className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                >
                  <kbd className="px-1.5 py-0.5 text-[10px] font-medium text-[#0F172A] bg-white border border-[#CBD5E1] rounded-[6px] shadow-[0_1px_0_#CBD5E1]">
                    {sc.key}
                  </kbd>
                  <span>{sc.label}</span>
                </button>
              ))}
            </div>

            {/* Interactive Catalog Box */}
            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-3.5 sm:p-5 shadow-xs space-y-4">
              {/* Top Bar: Title + Search */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-sm sm:text-base font-medium text-[#0F172A]">Products &amp; services</p>
                  <p className="text-[11px] font-normal text-[#64748B] tabular-nums">
                    {visibleItems.length} active items
                  </p>
                </div>

                <label className="flex items-center gap-2 px-3 py-2 rounded-[10px] border border-[#CBD5E1] bg-white focus-within:border-[#0A4FE0] text-xs sm:w-56">
                  <Search size={14} className="text-[#94A3B8] flex-shrink-0" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search item name or code..."
                    className="w-full min-w-0 outline-none text-[#0F172A] placeholder-[#94A3B8] text-xs font-normal bg-transparent"
                  />
                </label>
              </div>

              {/* Category + Product Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start min-w-0">
                <div className="sm:col-span-4 min-w-0 flex flex-wrap sm:flex-col gap-2">
                  {["All items", "General", "Beverages"].map((cat) => {
                    const activeCat = selectedCategory === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setSelectedCategory(cat)}
                        className={`flex-none flex items-center gap-2 px-3 py-2 rounded-[10px] text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                          activeCat
                            ? "bg-[#EFF6FF] text-[#0A4FE0] border-[#93C5FD]"
                            : "bg-white text-[#475569] border-[#E2E8F0] hover:bg-[#F8FAFC]"
                        }`}
                      >
                        {cat === "All items" ? <Layers size={13} /> : <Tag size={13} />}
                        <span className="truncate">{cat}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="sm:col-span-8 min-w-0 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {visibleItems.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-[12px] border border-[#E2E8F0] bg-white p-2.5 flex flex-col justify-between hover:border-[#93C5FD] transition-colors"
                    >
                      <div className="relative h-16 rounded-[8px] bg-[#F8FAFC] border border-[#F1F5F9] flex items-center justify-center mb-2.5">
                        <Tag size={20} className="text-[#0A4FE0]" />
                        <button
                          type="button"
                          onClick={() => handleAddItem(item)}
                          aria-label={`Add ${item.name} to bill`}
                          className="absolute bottom-1.5 right-1.5 w-6 h-6 rounded-[7px] bg-white border border-[#E2E8F0] hover:border-[#0A4FE0] text-[#0A4FE0] flex items-center justify-center shadow-xs cursor-pointer transition-colors"
                        >
                          <Plus size={13} />
                        </button>
                      </div>
                      <p className="text-xs font-semibold text-[#0F172A] truncate">{item.name}</p>
                      <div className="mt-1 flex items-center justify-between gap-1 text-[11px] tabular-nums">
                        <span className="font-semibold text-[#0A4FE0]">₹{item.price}</span>
                        <span className="text-[10px] text-[#64748B] truncate">{item.stock} pcs</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Simulated Live Offline Bill Footer */}
              <div className="pt-3 border-t border-[#F1F5F9] flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 text-xs text-[#475569] tabular-nums">
                  <span className="w-2 h-2 rounded-full bg-[#10B981] animate-pulse" />
                  <span className="font-medium text-[#0F172A]">
                    Active Bill: {totalCount} {totalCount === 1 ? "item" : "items"}
                  </span>
                  <span className="text-[#94A3B8]">•</span>
                  <span className="font-semibold text-[#0A4FE0]">₹{billTotal}</span>
                </div>

                <button
                  type="button"
                  onClick={handleSaveBill}
                  disabled={billItems.length === 0}
                  className="btn-sharp inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] bg-[#0A4FE0] hover:bg-[#0639A8] text-white text-xs font-semibold cursor-pointer disabled:opacity-40"
                >
                  {billSaved ? (
                    <>
                      <Check size={13} />
                      <span>Saved Offline!</span>
                    </>
                  ) : (
                    <>
                      <Receipt size={13} />
                      <span>Save Bill (F9)</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </Motion.div>
      </div>
    </section>
  );
};

export default OlaibooksShowcase;
