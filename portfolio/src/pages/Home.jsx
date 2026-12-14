import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { motion as Motion, AnimatePresence } from "framer-motion";
import { SMOOTH_EASE, SCROLL_VIEWPORT, revealUp, revealScale } from "../utils/motionPresets";
import {
  FaArrowRight,
  FaCheckCircle,
  FaCode,
  FaRobot,
  FaChartLine,
  FaMobileAlt,
  FaRocket,
  FaAward,
  FaDatabase,
  FaServer,
  FaLock,
  FaStar,
} from "react-icons/fa";
import {
  SiReact,
  SiPostgresql,
  SiPython,
  SiNextdotjs,
  SiFlutter,
  SiMongodb,
  SiFigma,
} from "react-icons/si";
import { FiActivity, FiCpu, FiLayers, FiSearch, FiShoppingBag, FiZap, FiCheck } from "react-icons/fi";

import Hero from "../components/Hero";
import TrustedPartners from "../components/TrustedPartners";
import Services from "../components/Services";
import Portfolio from "../components/Portfolio";
import OlaibooksShowcase from "../components/OlaibooksShowcase";
import Reviews from "../components/Reviews";
import FAQ from "../components/FAQ";
import Seo from "../components/Seo";

/* =========================================================================
   INTERACTIVE SPECTRUM & BACKEND-INTEGRATED FEATURE SHOWCASE FOR HOME
   ========================================================================= */

const capabilitiesTabs = [
  {
    id: "crm",
    title: "CRM & UI Dashboards",
    pill: "MERN & Postgres Core",
    icon: FaChartLine,
    color: "#0A4FE0",
    bg: "bg-[#EFF6FF]",
    summary:
      "Custom CRM systems, analytics control centers, sales pipelines, and role-based access portals built for operational speed.",
    deliverables: ["Custom CRM Platforms", "SaaS UI Dashboards", "Sales Pipelines", "Role-Based Auth"],
    stack: [
      { name: "React", icon: SiReact, color: "#61DAFB" },
      { name: "PostgreSQL", icon: SiPostgresql, color: "#336791" },
      { name: "Node.js", icon: FaServer, color: "#22C55E" },
      { name: "MongoDB", icon: SiMongodb, color: "#10AA50" },
    ],
    metric: "MERN & Postgres Core",
    widgetTitle: "Sales & Pipeline Analytics",
    widgetValue: "99.9%",
    widgetStatus: "+22.4% Revenue Growth",
  },
  {
    id: "ecommerce",
    title: "Landing & E-Commerce",
    pill: "Core Web Vitals",
    icon: FaRocket,
    color: "#059669",
    bg: "bg-[#ECFDF5]",
    summary:
      "High-converting landing pages, D2C storefronts, instant checkout engines, and technical SEO foundations for maximum revenue.",
    deliverables: ["Landing Pages", "D2C/B2B Storefronts", "Instant Checkout", "Technical SEO"],
    stack: [
      { name: "Next.js", icon: SiNextdotjs, color: "#0F172A" },
      { name: "Figma", icon: SiFigma, color: "#F24E1E" },
      { name: "SEO Engine", icon: FiSearch, color: "#10B981" },
      { name: "React", icon: SiReact, color: "#61DAFB" },
    ],
    metric: "Performance-focused builds",
    widgetTitle: "Direct Storefront Checkout",
    widgetValue: "0.4s",
    widgetStatus: "Frictionless Conversion",
  },
  {
    id: "ai",
    title: "Python AI Agents",
    pill: "24/7 Autonomous Sync",
    icon: FaRobot,
    color: "#D97706",
    bg: "bg-[#FFFBEB]",
    summary:
      "Autonomous Python AI agents, LangChain workflow routing, lead qualification, and 24/7 automated business task execution.",
    deliverables: ["Autonomous AI Agents", "Workflow Automation", "LLM Customer Bots", "Database Webhooks"],
    stack: [
      { name: "Python", icon: SiPython, color: "#3776AB" },
      { name: "PostgreSQL", icon: SiPostgresql, color: "#336791" },
      { name: "AI Agents", icon: FiCpu, color: "#D97706" },
      { name: "FastAPI", icon: FaServer, color: "#0A4FE0" },
    ],
    metric: "24/7 Autonomous Sync",
    widgetTitle: "AI Automation Agent Engine",
    widgetValue: "1,240+",
    widgetStatus: "Tasks Auto-Executed / day",
  },
  {
    id: "mobile",
    title: "Flutter & React Native",
    pill: "60fps Cross-Platform UI",
    icon: FaMobileAlt,
    color: "#0284C7",
    bg: "bg-[#F0F9FF]",
    summary:
      "Cross-platform mobile apps engineered with 60fps animations, native camera/sensor integrations, offline sync, and app store deployment.",
    deliverables: ["Flutter iOS & Android", "React Native Apps", "Offline Sync", "Store Deployment"],
    stack: [
      { name: "Flutter", icon: SiFlutter, color: "#0284C7" },
      { name: "React Native", icon: SiReact, color: "#2563EB" },
      { name: "Mobile UI/UX", icon: FaMobileAlt, color: "#0A4FE0" },
    ],
    metric: "60fps Cross-Platform UI",
    widgetTitle: "iOS & Android Mobile Apps",
    widgetValue: "60 FPS",
    widgetStatus: "Native Device Caching",
  },
];

const previewRowsByTab = {
  crm: [
    { label: "Enterprise Lead Pipeline", status: "Active", accent: "text-[#38BDF8]" },
    { label: "Role-Based Access Auth", status: "Verified", accent: "text-emerald-400" },
    { label: "Postgres Analytics Sync", status: "Live", accent: "text-amber-300" },
  ],
  ecommerce: [
    { label: "Storefront Core Vitals", status: "0.4s LCP", accent: "text-emerald-400" },
    { label: "Instant Razorpay Flow", status: "Active", accent: "text-[#38BDF8]" },
    { label: "Technical SEO Schema", status: "Indexed", accent: "text-amber-300" },
  ],
  ai: [
    { label: "Intent Classifier Agent", status: "Running", accent: "text-amber-300" },
    { label: "PostgreSQL Lead Enrich", status: "Synced", accent: "text-[#38BDF8]" },
    { label: "WhatsApp Auto-Dispatch", status: "24/7", accent: "text-emerald-400" },
  ],
  mobile: [
    { label: "Flutter Render Engine", status: "60 FPS", accent: "text-[#38BDF8]" },
    { label: "Offline Queue Cache", status: "Ready", accent: "text-emerald-400" },
    { label: "iOS & Android Builds", status: "Live", accent: "text-amber-300" },
  ],
};

const HomeInteractiveSpectrum = () => {
  const [activeIdx, setActiveIdx] = useState(0);
  const [projectCount, setProjectCount] = useState(6);
  const [pulseStep, setPulseStep] = useState(0);
  const currentTab = capabilitiesTabs[activeIdx];
  const simRows = previewRowsByTab[currentTab.id] || previewRowsByTab.crm;
  const activeSimRow = pulseStep % simRows.length;

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${import.meta.env.VITE_BACKEND_URL}/api/projects`, { signal: controller.signal })
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setProjectCount(data.length);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setPulseStep((prev) => (prev + 1) % 6);
    }, 1050);
    return () => clearInterval(timer);
  }, []);

  return (
    <section className="py-12 sm:py-16 px-4 sm:px-6 md:px-10 lg:px-16 bg-[#F8FAFC] relative overflow-hidden select-none border-b border-[#E2E8F0]">
      {/* Background Subtle Silver Grid */}
      <div
        className="absolute inset-0 z-0 opacity-[0.04] pointer-events-none"
        style={{
          backgroundImage: "radial-gradient(#0A4FE0 1.5px, transparent 1.5px)",
          backgroundSize: "28px 28px",
        }}
      />

      <div className="max-w-[1520px] mx-auto relative z-10">
        
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto mb-8 sm:mb-12">
          <Motion.div {...revealUp(0, 22)}>
            <div className="inline-flex items-center gap-2 bg-white text-[#0A4FE0] text-xs font-semibold px-4 sm:px-5 py-2 rounded-full tracking-widest mb-4 uppercase shadow-sm border border-[#E2E8F0]">
              <span className="w-2 h-2 rounded-full bg-[#0A4FE0] animate-pulse" />
              HOW WE HELP TEAMS GROW
            </div>

            <h2 className="text-3xl sm:text-5xl font-normal text-[#0F172A] leading-[1.12] tracking-[-0.03em]">
              Software Built for <span className="text-[#0A4FE0]">Everyday Business Impact</span>
            </h2>

            <p className="mt-3 text-[#64748B] text-sm sm:text-lg font-normal max-w-2xl mx-auto">
              Explore how our engineers design and build CRM systems, online stores, practical AI workflows, and mobile apps tailored to how your team works.
            </p>
          </Motion.div>
        </div>

        {/* Responsive 4-Card Capability Switcher (2x2 on Mobile/Tablet, 4-col on Laptop/Desktop) */}
        <Motion.div
          {...revealUp(0.08, 16)}
          className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 mb-6 sm:mb-8"
        >
          {capabilitiesTabs.map((tab, idx) => {
            const Icon = tab.icon;
            const isActive = activeIdx === idx;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveIdx(idx)}
                className={`relative flex items-center gap-2.5 sm:gap-3 p-3 sm:p-4 rounded-[12px] text-left transition-all duration-200 cursor-pointer border min-w-0 ${
                  isActive
                    ? "text-white border-[#0A4FE0] shadow-[0_12px_28px_-6px_rgba(10,79,224,0.38)]"
                    : "bg-white text-[#0F172A] hover:bg-[#F1F5F9] border-[#E2E8F0] hover:border-[#CBD5E1]"
                }`}
              >
                {isActive && (
                  <Motion.span
                    layoutId="spectrum-tab-bg"
                    transition={{ type: "spring", stiffness: 360, damping: 30 }}
                    className="absolute inset-0 rounded-[12px] bg-[#0A4FE0] -z-0"
                  />
                )}
                <div
                  className={`relative z-10 w-8 h-8 sm:w-9 sm:h-9 rounded-[8px] flex items-center justify-center flex-shrink-0 ${
                    isActive ? "bg-white/15 text-white" : "bg-[#EFF6FF] text-[#0A4FE0]"
                  }`}
                >
                  <Icon size={15} />
                </div>
                <div className="relative z-10 min-w-0 flex-1">
                  <span className="block text-[11px] sm:text-xs font-semibold truncate leading-tight">
                    {tab.title}
                  </span>
                  <span
                    className={`block text-[9.5px] sm:text-[10px] font-normal truncate mt-0.5 ${
                      isActive ? "text-[#DBEAFE]" : "text-[#64748B]"
                    }`}
                  >
                    {tab.pill}
                  </span>
                </div>
              </button>
            );
          })}
        </Motion.div>

        {/* Unified Showcase Console Card */}
        <Motion.div {...revealScale(0.12, 0.97)}>
        <AnimatePresence mode="wait">
          <Motion.div
            key={currentTab.id}
            initial={{ opacity: 0, y: 12, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.985 }}
            transition={{ duration: 0.3, ease: SMOOTH_EASE }}
            className="bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-7 lg:p-9 shadow-[0_20px_50px_-15px_rgba(15,23,42,0.08)] border border-[#E2E8F0] grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch"
          >
            {/* Left Content Column */}
            <div className="lg:col-span-7 flex flex-col justify-between space-y-5">
              <div className="space-y-4">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-[8px] text-[11px] font-mono font-medium bg-[#EFF6FF] text-[#0A4FE0] border border-[#BFDBFE]">
                  <FiZap size={12} /> {currentTab.pill}
                </div>

                <h3 className="text-2xl sm:text-3xl lg:text-4xl font-normal text-[#0F172A] tracking-[-0.03em] leading-snug">
                  {currentTab.title}
                </h3>

                <p className="text-sm sm:text-base text-[#64748B] font-normal leading-relaxed">
                  {currentTab.summary}
                </p>

                {/* Non-Truncated Deliverables Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  {currentTab.deliverables.map((item, dIdx) => (
                    <Motion.div
                      key={`${currentTab.id}-${dIdx}`}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.25, delay: dIdx * 0.05 }}
                      className="flex items-center gap-2.5 bg-[#F8FAFC] px-3.5 py-2.5 rounded-[10px] border border-[#E2E8F0]/90 text-xs font-medium text-[#334155]"
                    >
                      <span className="w-5 h-5 rounded-[6px] bg-[#ECFDF5] text-[#10B981] flex items-center justify-center flex-shrink-0">
                        <FiCheck size={11} />
                      </span>
                      <span className="leading-snug">{item}</span>
                    </Motion.div>
                  ))}
                </div>
              </div>

              {/* Tech Stack Chips */}
              <div className="pt-4 border-t border-[#F1F5F9]">
                <p className="text-[10px] font-mono uppercase tracking-widest text-[#94A3B8] font-medium mb-2.5">
                  Core Technology Stack
                </p>
                <div className="flex flex-wrap gap-2">
                  {currentTab.stack.map((t, tIdx) => {
                    const TIcon = t.icon;
                    return (
                      <span
                        key={tIdx}
                        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-[10px] text-xs font-medium bg-[#F8FAFC] text-[#0F172A] border border-[#E2E8F0]"
                      >
                        <TIcon size={14} style={{ color: t.color }} />
                        <span>{t.name}</span>
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right Animated Live Console Preview */}
            <div className="lg:col-span-5 bg-gradient-to-br from-[#090D1A] via-[#0F172A] to-[#1E293B] rounded-2xl p-4 sm:p-6 text-white shadow-2xl relative overflow-hidden flex flex-col justify-between gap-4 border border-white/15">
              {/* Ambient Radial Lights & Live Telemetry Scan */}
              <div className="absolute top-0 right-0 w-48 h-48 bg-[#0A4FE0]/30 rounded-full blur-2xl pointer-events-none" />
              <div className="pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-[#38BDF8]/10 to-transparent animate-scan-beam" />

              {/* Console Header */}
              <div className="flex items-center justify-between gap-2 z-10 w-full">
                <div className="flex items-center gap-2 bg-white/10 px-2.5 py-1.5 rounded-[8px] backdrop-blur-md border border-white/15 min-w-0">
                  <span className="w-2 h-2 rounded-full bg-[#10B981] animate-ping flex-shrink-0" />
                  <span className="text-[10px] sm:text-xs font-mono font-medium truncate">{currentTab.widgetTitle}</span>
                </div>
                <span className="text-[10px] font-mono bg-[#0A4FE0] text-white px-2.5 py-1 rounded-[8px] font-medium flex-shrink-0 whitespace-nowrap border border-white/20">
                  Live Engine
                </span>
              </div>

              {/* Hero KPI + Equalizer */}
              <div className="z-10 flex items-center justify-between gap-3 bg-white/[0.06] border border-white/10 rounded-[12px] p-3.5">
                <div className="min-w-0">
                  <p className="text-3xl sm:text-4xl font-normal font-mono tracking-tight text-white tabular-nums leading-none">
                    {currentTab.widgetValue}
                  </p>
                  <p className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-mono font-medium text-emerald-400">
                    <FiActivity size={12} className="flex-shrink-0" />
                    <span className="truncate">{currentTab.widgetStatus}</span>
                  </p>
                </div>

                <div className="flex items-end gap-1.5 h-9 flex-shrink-0" aria-hidden="true">
                  {[36, 62, 48, 86, 68, 95].map((heightVal, barIdx) => {
                    const isHot = barIdx === pulseStep;
                    return (
                      <Motion.span
                        key={barIdx}
                        className="w-1.5 rounded-t-sm"
                        animate={{
                          height: isHot ? `${Math.min(100, heightVal + 14)}%` : `${Math.max(24, heightVal - 10)}%`,
                          backgroundColor: isHot ? "#38BDF8" : "rgba(255,255,255,0.25)",
                        }}
                        transition={{ duration: 0.35, ease: SMOOTH_EASE }}
                      />
                    );
                  })}
                </div>
              </div>

              {/* Simulated Pipeline Rows */}
              <div className="space-y-1.5 z-10">
                {simRows.map((row, rIdx) => {
                  const isActiveRow = rIdx === activeSimRow;
                  return (
                    <div
                      key={row.label}
                      className={`flex items-center justify-between gap-2 px-3 py-2 rounded-[10px] border text-[11px] font-mono transition-all duration-300 ${
                        isActiveRow
                          ? "bg-white/15 border-[#38BDF8]/40 text-white"
                          : "bg-white/[0.05] border-white/10 text-white/75"
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${
                            isActiveRow ? "bg-[#38BDF8] animate-ping" : "bg-white/35"
                          }`}
                        />
                        <span className="truncate">{row.label}</span>
                      </span>
                      <span className={`font-medium flex-shrink-0 ${row.accent}`}>{row.status}</span>
                    </div>
                  );
                })}
              </div>

              {/* Bottom Live Sync Strip */}
              <div className="bg-white/10 backdrop-blur-md px-3 py-2.5 rounded-[10px] border border-white/15 flex items-center justify-between text-[11px] font-mono z-10">
                <span className="text-white/80 font-medium">AK WebFlair Architecture</span>
                <span className="text-[#38BDF8] font-medium inline-flex items-center gap-1">
                  Synced <FiCheck size={12} />
                </span>
              </div>
            </div>
          </Motion.div>
        </AnimatePresence>
        </Motion.div>

        {/* Dynamic Backend Stat Banner */}
        <Motion.div
          initial={{ opacity: 0, y: 26, scale: 0.98 }}
          whileInView={{ opacity: 1, y: 0, scale: 1 }}
          viewport={SCROLL_VIEWPORT}
          transition={{ duration: 0.55, ease: SMOOTH_EASE }}
          className="mt-10 w-full bg-[#0A4FE0] text-white rounded-[2.2rem] p-6 sm:p-10 shadow-[0_20px_50px_-15px_rgba(10,79,224,0.35)] relative overflow-hidden flex flex-col lg:flex-row items-center justify-between gap-6 border border-white/20"
        >
          {/* Ambient Glow */}
          <div className="absolute top-0 right-0 w-[450px] h-[450px] bg-white/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/3 pointer-events-none" />

          <div className="max-w-xl text-center lg:text-left relative z-10">
            <div className="inline-flex items-center gap-2 bg-white/15 backdrop-blur-md px-4 py-1.5 rounded-full text-xs font-medium text-white mb-3 border border-white/20">
              <FaAward size={14} /> Dedicated Engineering Team
            </div>
            <h3 className="text-2xl sm:text-3xl font-normal text-white tracking-[-0.03em] leading-tight">
              Have a software project in mind?
            </h3>
            <p className="text-[#F1F5F9] text-sm font-normal mt-1">
              From early discovery and clean design to launch and ongoing support, we stay with your team.
            </p>
          </div>

          {/* DYNAMIC BACKEND STATS GRID - Sleek Grid on Mobile/Tablet */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 w-full lg:w-auto relative z-10">
            {[
              { val: `${projectCount}+`, label: "Projects Delivered" },
              { val: "24/7", label: "Ongoing Support" },
              { val: "CWV", label: "Fast Performance" },
              { val: "5.0", isRating: true, label: "Client Rating" },
            ].map((stat, i) => (
              <Motion.div
                key={i}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={SCROLL_VIEWPORT}
                transition={{ duration: 0.45, delay: 0.08 * i, ease: SMOOTH_EASE }}
                whileHover={{ y: -2 }}
                className="bg-white/10 backdrop-blur-md border border-white/20 p-2.5 sm:p-4 rounded-2xl text-center flex flex-col justify-center min-w-0"
              >
                <p className="text-base sm:text-2xl font-medium text-white font-mono leading-none mb-1 inline-flex items-center justify-center gap-1 truncate tabular-nums">
                  <span>{stat.val}</span>
                  {stat.isRating && <FaStar size={12} className="text-amber-300 flex-shrink-0" />}
                </p>
                <p className="text-[9px] sm:text-xs font-medium text-[#CBD5E1] truncate">
                  {stat.label}
                </p>
              </Motion.div>
            ))}
          </div>

          <div className="relative z-10 flex-shrink-0">
            <Link
              to="/support"
              className="btn-sharp group inline-flex items-center gap-2 bg-white text-[#0A4FE0] hover:bg-[#F1F5F9] font-semibold text-xs sm:text-sm px-7 py-3.5 rounded-[10px] border border-white/70 shadow-xl"
            >
              <span>Start Project</span>
              <FaArrowRight size={13} className="transition-transform duration-200 group-hover:translate-x-1" />
            </Link>
          </div>
        </Motion.div>

      </div>
    </section>
  );
};

/* =========================================================================
   MAIN HOME PAGE COMPONENT WITH ZERO GAPS & CLEAN PAGE FLOW
   ========================================================================= */

const Home = () => {
  return (
    <div className="pt-0 bg-[#F8FAFC]">
      <Seo path="/" />
      <Hero />
      <TrustedPartners />
      <HomeInteractiveSpectrum />
      <Services />
      <Portfolio />
      <OlaibooksShowcase compact />
      <Reviews />
      <FAQ />
    </div>
  );
};

export default Home;
