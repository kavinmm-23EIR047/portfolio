import { useState, useEffect } from "react";
import { Menu, X, ChevronDown, Sparkles, ArrowRight, Layers, PhoneCall } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import {
  FaLaptopCode,
  FaRobot,
  FaPalette,
  FaPhoneAlt,
  FaLayerGroup,
  FaCube,
  FaLink,
  FaHeadset,
  FaCode,
  FaChartLine,
  FaRocket,
  FaMobileAlt,
  FaSearch,
} from "react-icons/fa";
import { SiReact, SiPostgresql, SiPython, SiNextdotjs, SiFlutter, SiFigma } from "react-icons/si";
import { Link, useLocation } from "react-router-dom";
import BrandLogo from "./BrandLogo";

const navLinks = [
  { path: "/", label: "Home", icon: FaLaptopCode },
  { path: "/services", label: "Services", icon: FaLayerGroup, hasDropdown: true },
  { path: "/products", label: "Work & Products", icon: FaCube },
  { path: "/about", label: "About Us", icon: FaRobot },
  { path: "/support", label: "Contact", icon: FaHeadset },
];

const mobileServiceCapabilities = [
  {
    title: "CRM & UI Dashboards",
    desc: "Custom CRM, executive analytics & sales pipelines.",
    path: "/services",
    icon: FaChartLine,
    color: "#0A4FE0",
    bg: "bg-[#EFF6FF]",
  },
  {
    title: "Landing & E-Commerce",
    desc: "D2C storefronts, Razorpay checkout & technical SEO.",
    path: "/services",
    icon: FaRocket,
    color: "#059669",
    bg: "bg-[#ECFDF5]",
  },
  {
    title: "Python AI Agents",
    desc: "Autonomous workflow agents & 24/7 bots.",
    path: "/services",
    icon: FaRobot,
    color: "#D97706",
    bg: "bg-[#FFFBEB]",
  },
  {
    title: "MERN & PostgreSQL",
    desc: "Relational database models & RESTful API engines.",
    path: "/services",
    icon: SiReact,
    color: "#10AA50",
    bg: "bg-[#F0FDF4]",
  },
  {
    title: "Flutter & React Native",
    desc: "60fps iOS/Android cross-platform apps.",
    path: "/services",
    icon: SiFlutter,
    color: "#0284C7",
    bg: "bg-[#F0F9FF]",
  },
  {
    title: "SEO & Core Web Vitals",
    desc: "Core Web Vitals improvements & technical SEO.",
    path: "/services",
    icon: FaSearch,
    color: "#7C3AED",
    bg: "bg-[#F5F3FF]",
  },
];

const megaSections = [
  {
    id: "web",
    label: "Web Apps",
    Icon: FaLaptopCode,
    title: "Web Platforms & Applications",
    description: "Scalable web applications and modern dashboards tailored for your business needs.",
    features: [
      ["Custom Web Apps", "Tailored solutions for your business."],
      ["Business Portals", "Secure & scalable platforms."],
      ["Admin Dashboards", "Real-time analytics & insights."],
      ["Web Integrations", "Connect with third-party tools."],
      ["E-Commerce Solutions", "Feature-rich online stores."],
      ["Maintenance & Support", "Reliable long-term support."],
    ],
  },
  {
    id: "automation",
    label: "Automation & AI",
    Icon: FaRobot,
    title: "Automation & AI Solutions",
    description: "Intelligent workflows that reduce manual effort and create more time for meaningful work.",
    features: [
      ["AI Assistants", "Always-on, helpful experiences."],
      ["Workflow Automation", "Remove repetitive business tasks."],
      ["Smart Integrations", "Connect your systems together."],
      ["AI Content Tools", "Create faster with reliable context."],
      ["Data Intelligence", "Turn signals into clear decisions."],
      ["Ongoing Optimisation", "Improve as your business grows."],
    ],
  },
  {
    id: "design",
    label: "UI/UX Design",
    Icon: FaPalette,
    title: "UI/UX & Product Design",
    description: "Clear, thoughtful interfaces that turn complex products into simple customer journeys.",
    features: [
      ["Product Discovery", "Clarify the right product direction."],
      ["Design Systems", "A consistent visual foundation."],
      ["Responsive Interfaces", "Designed for every screen."],
      ["Interactive Prototypes", "Validate ideas early."],
      ["User Flows", "Make every action intuitive."],
      ["Design Support", "Keep the product evolving."],
    ],
  },
  {
    id: "products",
    label: "SaaS & Products",
    Icon: FaCube,
    title: "Olaibooks & SaaS Products",
    description: "Ready-to-deploy business software led by Olaibooks offline POS & billing, alongside adaptable SaaS foundations.",
    ctaTo: "/products#olaibooks",
    ctaLabel: "Explore Olaibooks & SaaS products",
    features: [
      ["Olaibooks Billing POS", "Offline-first checkout & stock control.", "/products#olaibooks"],
      ["Starter Kits", "Launch with strong foundations.", "/products"],
      ["Dashboard Templates", "Polished, practical interfaces.", "/products"],
      ["Auth & Billing", "Essential SaaS flows included.", "/services"],
      ["API Foundations", "Built to extend with confidence.", "/services"],
      ["Deployment Setup", "Ready for your cloud workflow.", "/services"],
    ],
  },
  {
    id: "integration",
    label: "Integration",
    Icon: FaLink,
    title: "Integrations & Connected Systems",
    description: "Bring your tools, teams, and customer data together in one reliable workflow.",
    features: [
      ["API Development", "Reliable service connections."],
      ["CRM Integration", "Keep customer data in sync."],
      ["Payment Systems", "Safe, smooth transactions."],
      ["Cloud Services", "Connect your modern stack."],
      ["Data Migration", "Move data without the mess."],
      ["System Audits", "Find smarter ways to connect."],
    ],
  },
  {
    id: "support",
    label: "Support & Consulting",
    Icon: FaHeadset,
    title: "Support & Technical Consulting",
    description: "Hands-on guidance and dependable support for each stage of your digital product.",
    features: [
      ["Technical Strategy", "Choose the right next step."],
      ["Product Audits", "Reveal opportunities to improve."],
      ["Performance Tuning", "Keep products fast and stable."],
      ["Security Reviews", "Protect what matters."],
      ["Team Enablement", "Help teams work with confidence."],
      ["Dedicated Support", "A reliable partner when needed."],
    ],
  },
];

const Header = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [activeMegaSection, setActiveMegaSection] = useState("web");
  const [mobileServicesOpen, setMobileServicesOpen] = useState(false);

  const location = useLocation();
  const activeMega = megaSections.find((section) => section.id === activeMegaSection) || megaSections[0];

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 15);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    setIsOpen(false);
    setDropdownOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setDropdownOpen(false);
        setIsOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <>
      <header
        onMouseLeave={() => setDropdownOpen(false)}
        className={`sticky top-0 left-0 w-full z-50 transition-all duration-300 ${
          scrolled
            ? "bg-[#0A4FE0]/95 backdrop-blur-xl shadow-[0_10px_30px_-10px_rgba(10,79,224,0.4)] border-b border-white/15 py-2.5 md:py-3.5"
            : "bg-[#0A4FE0] border-b border-white/10 py-3.5 md:py-4"
        }`}
      >
        <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 flex items-center justify-between gap-3 lg:gap-4">
          
          {/* BRAND LOGO */}
          <Link to="/" className="flex items-center gap-2.5 sm:gap-3 cursor-pointer group flex-shrink-0">
            <div className="w-10 h-10 md:w-11 md:h-11 rounded-[10px] bg-white/15 backdrop-blur-md p-1 flex items-center justify-center border border-white/25 shadow-sm group-hover:scale-105 transition-transform duration-200 overflow-hidden">
              <BrandLogo className="w-full h-full object-cover rounded-[7px]" />
            </div>
            <div className="flex flex-col">
              <span className="text-xl sm:text-2xl font-semibold text-white tracking-tight leading-none">
                WebFlair
              </span>
              <span className="text-[9.5px] uppercase font-medium tracking-[0.18em] text-[#DBEAFE] mt-0.5 hidden sm:block">
                Technologies
              </span>
            </div>
          </Link>

          {/* DESKTOP NAVIGATION */}
          <nav className="hidden lg:flex items-center gap-1 bg-white/[0.1] p-1.5 rounded-[12px] border border-white/20 backdrop-blur-md">
            {navLinks.map((link) => {
              const isRouteActive = location.pathname === link.path;
              const isSelected = link.hasDropdown
                ? dropdownOpen || isRouteActive
                : isRouteActive && !dropdownOpen;

              if (link.hasDropdown) {
                return (
                  <div
                    key={link.path}
                    onMouseEnter={() => setDropdownOpen(true)}
                  >
                    <Link
                      to={link.path}
                      onFocus={() => setDropdownOpen(true)}
                      onClick={() => setDropdownOpen(false)}
                      aria-expanded={dropdownOpen}
                      className={`relative flex items-center gap-1.5 text-[13px] xl:text-sm font-medium tracking-tight px-3.5 xl:px-4 py-2 rounded-[9px] transition-all duration-200 whitespace-nowrap ${
                        isSelected
                          ? "bg-white text-[#0A4FE0] shadow-sm"
                          : "text-white hover:text-white hover:bg-white/15"
                      }`}
                    >
                      <span>{link.label}</span>
                      <ChevronDown
                        size={14}
                        className={`transition-transform duration-200 ${dropdownOpen ? "rotate-180" : ""}`}
                      />
                    </Link>
                  </div>
                );
              }

              return (
                <Link
                  key={link.path}
                  to={link.path}
                  onMouseEnter={() => setDropdownOpen(false)}
                  className={`relative text-[13px] xl:text-sm font-medium tracking-tight px-3.5 xl:px-4 py-2 rounded-[9px] transition-all duration-200 whitespace-nowrap ${
                    isSelected
                      ? "bg-white text-[#0A4FE0] shadow-sm"
                      : "text-white hover:text-white hover:bg-white/15"
                  }`}
                >
                  <span>{link.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* RIGHT ACTION BUTTONS */}
          <div className="hidden lg:flex items-center gap-2.5 xl:gap-3 flex-shrink-0">
            <a
              href="tel:+919600732162"
              className="hidden xl:inline-flex items-center gap-1.5 text-xs font-medium text-white/90 hover:text-white transition-colors px-2 py-2 whitespace-nowrap tabular-nums"
            >
              <PhoneCall size={13} />
              <span>+91 96007 32162</span>
            </a>
            <Link
              to="/support"
              className="btn-sharp inline-flex items-center gap-2 bg-white text-[#0A4FE0] hover:bg-[#F1F5F9] font-semibold text-[13px] xl:text-sm px-4 xl:px-5 py-2.5 rounded-[10px] border border-white/60 shadow-[0_6px_20px_rgba(0,0,0,0.16)] whitespace-nowrap"
            >
              <FaPhoneAlt size={12} />
              <span>Talk to Us</span>
            </Link>
          </div>

          {/* MOBILE & TABLET MENU TOGGLE */}
          <div className="flex items-center gap-2.5 lg:hidden">
            <Link
              to="/support"
              className="btn-sharp hidden sm:inline-flex items-center gap-1.5 bg-white text-[#0A4FE0] hover:bg-[#F1F5F9] font-semibold text-xs px-3.5 py-2 rounded-[10px] shadow-sm whitespace-nowrap"
            >
              <span>Talk to Us</span>
            </Link>
            <button
              className="w-10 h-10 bg-white/15 hover:bg-white/25 border border-white/25 rounded-[10px] flex items-center justify-center text-white cursor-pointer transition-colors"
              onClick={() => setIsOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={21} />
            </button>
          </div>
        </div>

        {/* RESPONSIVE FULL-WIDTH CENTERED MEGA MENU (1024px+) */}
        <AnimatePresence>
          {dropdownOpen && (
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.99 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              onMouseEnter={() => setDropdownOpen(true)}
              onMouseLeave={() => setDropdownOpen(false)}
              className="hidden lg:block absolute top-full inset-x-4 lg:inset-x-8 xl:inset-x-10 pt-2.5 z-50 pointer-events-auto"
            >
              <div className="mx-auto w-full max-w-[1180px] grid grid-cols-[232px_minmax(0,1fr)_270px] xl:grid-cols-[248px_minmax(0,1fr)_310px] overflow-hidden rounded-2xl border border-[#DCE8FA] bg-white shadow-[0_30px_75px_-18px_rgba(4,45,130,0.38)]">
                <aside className="border-r border-[#e1ebfa] bg-[#f7faff] p-4">
                  <p className="mb-2.5 px-2.5 pt-1 text-[10px] font-semibold tracking-[.16em] text-[#7185aa]">
                    SOLUTIONS &amp; SERVICES
                  </p>
                  <div className="space-y-1">
                    {megaSections.map(({ id, label, Icon }) => (
                      <button
                        key={id}
                        type="button"
                        onMouseEnter={() => setActiveMegaSection(id)}
                        onFocus={() => setActiveMegaSection(id)}
                        className={`flex w-full items-center gap-2.5 rounded-[10px] px-2.5 py-2.5 text-left text-[13px] xl:text-sm font-medium transition-all cursor-pointer ${
                          activeMega.id === id
                            ? "bg-[#e9f1ff] text-[#0956ed] shadow-xs"
                            : "text-[#122452] hover:bg-white hover:text-[#0956ed]"
                        }`}
                      >
                        <span
                          className={`grid h-8 w-8 flex-shrink-0 place-items-center rounded-[8px] transition-colors ${
                            activeMega.id === id
                              ? "bg-white text-[#0a58ee] shadow-xs"
                              : "bg-transparent text-[#193a7a]"
                          }`}
                        >
                          <Icon size={16} />
                        </span>
                        <span className="flex-1 whitespace-nowrap">{label}</span>
                        <ArrowRight size={14} className={`flex-shrink-0 transition-opacity ${activeMega.id === id ? "opacity-100" : "opacity-0"}`} />
                      </button>
                    ))}
                  </div>
                </aside>

                <section className="p-6 xl:p-8 min-w-0 flex flex-col justify-between">
                  <div>
                    <p className="mb-1.5 text-[10px] font-semibold tracking-[.16em] text-[#7587aa]">
                      {activeMega.label.toUpperCase()}
                    </p>
                    <h2 className="text-xl xl:text-[1.45rem] font-normal tracking-tight text-[#0a1c52]">
                      {activeMega.title}
                    </h2>
                    <p className="mt-1 max-w-[480px] text-xs xl:text-sm font-normal leading-relaxed text-[#6579a3]">
                      {activeMega.description}
                    </p>
                    <div className="mt-5 xl:mt-6 grid grid-cols-2 gap-x-4 xl:gap-x-6 gap-y-3 xl:gap-y-4">
                      {activeMega.features.map(([title, copy, featureTo]) => (
                        <Link
                          key={title}
                          to={featureTo || "/services"}
                          onClick={() => setDropdownOpen(false)}
                          className="group flex items-start gap-2.5 xl:gap-3 min-w-0 p-2 -m-2 rounded-[10px] hover:bg-[#f4f8ff] transition-colors"
                        >
                          <span className="grid h-8 w-8 xl:h-9 xl:w-9 shrink-0 place-items-center rounded-[9px] bg-[#edf4ff] text-[#0956ed] group-hover:bg-[#0956ed] group-hover:text-white transition-colors">
                            <FaCode size={13} />
                          </span>
                          <span className="min-w-0">
                            <b className="block text-[13px] xl:text-sm font-semibold text-[#112452] group-hover:text-[#0956ed] leading-snug">
                              {title}
                            </b>
                            <small className="mt-0.5 block text-[11px] xl:text-xs leading-relaxed text-[#7284a7]">
                              {copy}
                            </small>
                          </span>
                        </Link>
                      ))}
                    </div>
                  </div>
                  <Link
                    to={activeMega.ctaTo || "/services"}
                    onClick={() => setDropdownOpen(false)}
                    className="mt-6 inline-flex items-center gap-2 text-xs xl:text-sm font-semibold text-[#0956ed] hover:gap-3 transition-all w-fit"
                  >
                    {activeMega.ctaLabel || `View all ${activeMega.label.toLowerCase()} solutions`} <ArrowRight size={15} />
                  </Link>
                </section>

                <aside className="relative overflow-hidden bg-gradient-to-br from-[#eaf2ff] via-[#f7faff] to-[#dbe9ff] p-5 xl:p-7 flex flex-col justify-between gap-4 border-l border-[#e6effc]">
                  <div className="absolute -right-14 -top-12 h-48 w-48 rounded-full bg-[#9bbcff]/30 blur-2xl pointer-events-none" />
                  <div className="relative z-10">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-[#0956ed] shadow-xs border border-[#dbeafe]">
                      <Sparkles size={13} className="text-amber-400" /> Client Favorite
                    </span>
                    <h3 className="mt-4 text-lg xl:text-[1.45rem] font-normal leading-[1.15] tracking-tight text-[#081a4b]">
                      Build Software Teams Love Using
                    </h3>
                    <p className="mt-2 text-xs xl:text-[13px] font-normal leading-relaxed text-[#58709c]">
                      Turn your goals into dependable software with engineers who stay close from planning to launch.
                    </p>
                    <Link
                      to="/support"
                      onClick={() => setDropdownOpen(false)}
                      className="btn-sharp mt-4 inline-flex items-center gap-2 rounded-[10px] bg-[#0a56ed] px-4 py-2.5 text-xs xl:text-sm font-semibold text-white shadow-[0_10px_22px_rgba(10,86,237,.25)] hover:bg-[#0639A8] group"
                    >
                      <span>Start a Project</span>
                      <ArrowRight size={15} className="transition-transform duration-200 group-hover:translate-x-0.5" />
                    </Link>
                  </div>
                  <div className="relative z-10 -mx-2 -mb-5 xl:-mb-7 flex justify-end pointer-events-none">
                    <img
                      src="/images/mega-menu-laptop-illustration.png"
                      alt="Illustrated laptop dashboard"
                      className="w-[185px] xl:w-[225px] object-contain drop-shadow-[0_16px_18px_rgba(31,93,201,.18)]"
                    />
                  </div>
                </aside>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* MOBILE MENU DRAWER */}
      <AnimatePresence>
        {isOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-[#061743]/70 backdrop-blur-sm z-[1040]"
              onClick={() => setIsOpen(false)}
            />
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 28, stiffness: 260 }}
              className="fixed top-0 right-0 h-[100dvh] w-[88%] max-w-[360px] z-[1050] p-4 sm:p-5 flex flex-col justify-between bg-white shadow-2xl border-l border-[#E2E8F0] overflow-y-auto"
            >
              <div>
                {/* DRAWER HEADER */}
                <div className="flex justify-between items-center mb-5 pb-3.5 border-b border-[#E2E8F0]">
                  <Link to="/" onClick={() => setIsOpen(false)} className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-[10px] bg-[#0A4FE0] p-1.5 flex items-center justify-center shadow-sm">
                      <BrandLogo className="w-full h-full" primaryColor="#FFFFFF" accentColor="#0A4FE0" badgeColor="#FFFFFF" />
                    </div>
                    <div className="flex flex-col">
                      <span className="font-semibold text-lg text-[#0F172A] leading-none tracking-tight">WebFlair</span>
                      <span className="text-[9px] uppercase font-medium text-[#0A4FE0] tracking-[0.16em] mt-0.5">
                        Technologies
                      </span>
                    </div>
                  </Link>
                  <button
                    onClick={() => setIsOpen(false)}
                    className="w-9 h-9 bg-[#F1F5F9] hover:bg-[#E2E8F0] rounded-[10px] flex items-center justify-center text-[#0F172A] transition-colors cursor-pointer"
                    aria-label="Close navigation menu"
                  >
                    <X size={18} />
                  </button>
                </div>

                {/* MOBILE NAV ITEMS */}
                <div className="flex flex-col gap-1.5">
                  {navLinks.map((link) => {
                    const isActive = location.pathname === link.path;
                    const Icon = link.icon;

                    if (link.hasDropdown) {
                      return (
                        <div key={link.path} className="flex flex-col">
                          {/* DROPDOWN TRIGGER BUTTON */}
                          <button
                            type="button"
                            className={`flex items-center justify-between py-2.5 px-3 rounded-[10px] font-medium text-sm transition-all cursor-pointer w-full text-left border ${
                              isActive || mobileServicesOpen
                                ? "bg-[#EFF6FF] text-[#0A4FE0] border-[#BFDBFE]"
                                : "text-[#0F172A] border-transparent hover:bg-[#F8FAFC]"
                            }`}
                            onClick={() => setMobileServicesOpen(!mobileServicesOpen)}
                          >
                            <div className="flex items-center gap-3">
                              <div
                                className={`w-8 h-8 rounded-[8px] flex items-center justify-center text-xs ${
                                  isActive || mobileServicesOpen
                                    ? "bg-[#0A4FE0] text-white"
                                    : "bg-[#F1F5F9] text-[#64748B]"
                                }`}
                              >
                                <Icon size={14} />
                              </div>
                              <span className="font-semibold">Services &amp; Capabilities</span>
                            </div>

                            <ChevronDown
                              size={16}
                              className={`transition-transform duration-300 ${
                                mobileServicesOpen ? "rotate-180 text-[#0A4FE0]" : "text-[#94A3B8]"
                              }`}
                            />
                          </button>

                          {/* ANIMATED SERVICES ACCORDION */}
                          <AnimatePresence>
                            {mobileServicesOpen && (
                              <motion.div
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: "auto" }}
                                exit={{ opacity: 0, height: 0 }}
                                transition={{ duration: 0.25, ease: "easeInOut" }}
                                className="overflow-hidden pl-3 pr-1 py-1.5 space-y-1 border-l-2 border-[#0A4FE0]/30 ml-5 my-1"
                              >
                                {mobileServiceCapabilities.map((item, cIdx) => {
                                  const CIcon = item.icon;
                                  return (
                                    <Link
                                      key={cIdx}
                                      to={item.path}
                                      onClick={() => {
                                        setIsOpen(false);
                                        setMobileServicesOpen(false);
                                      }}
                                      className="flex items-start gap-2.5 p-2 rounded-[10px] hover:bg-[#F8FAFC] transition-colors group"
                                    >
                                      <div
                                        className={`w-7 h-7 rounded-[7px] ${item.bg} flex items-center justify-center flex-shrink-0 text-xs mt-0.5`}
                                        style={{ color: item.color }}
                                      >
                                        <CIcon size={13} />
                                      </div>
                                      <div className="min-w-0">
                                        <p className="text-xs font-semibold text-[#0F172A] group-hover:text-[#0A4FE0] leading-snug">
                                          {item.title}
                                        </p>
                                        <p className="text-[10.5px] text-[#64748B] font-normal leading-tight mt-0.5">
                                          {item.desc}
                                        </p>
                                      </div>
                                    </Link>
                                  );
                                })}
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      );
                    }

                    return (
                      <Link
                        key={link.path}
                        to={link.path}
                        onClick={() => setIsOpen(false)}
                        className={`flex items-center gap-3 py-2.5 px-3 rounded-[10px] font-medium text-sm transition-all border ${
                          isActive
                            ? "bg-[#0A4FE0] text-white border-[#0A4FE0] shadow-sm"
                            : "text-[#0F172A] border-transparent hover:bg-[#F8FAFC]"
                        }`}
                      >
                        <div
                          className={`w-8 h-8 rounded-[8px] flex items-center justify-center text-xs ${
                            isActive ? "bg-white/20 text-white" : "bg-[#F1F5F9] text-[#64748B]"
                          }`}
                        >
                          <Icon size={14} />
                        </div>
                        <span className="font-semibold">{link.label}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>

              {/* DRAWER FOOTER WITH DIRECT CONTACT ACTIONS */}
              <div className="pt-4 mt-4 border-t border-[#E2E8F0] space-y-2.5">
                <a
                  href="tel:+919600732162"
                  className="flex items-center justify-between p-3 rounded-[10px] bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-medium text-[#0F172A] hover:bg-[#EFF6FF] transition-colors"
                >
                  <div className="flex items-center gap-2 text-[#0A4FE0]">
                    <PhoneCall size={14} />
                    <span className="font-semibold tabular-nums">+91 96007 32162</span>
                  </div>
                  <span className="text-[10px] font-medium text-[#059669] bg-[#ECFDF5] px-2 py-0.5 rounded-[6px]">
                    Direct Line
                  </span>
                </a>

                <Link
                  to="/support"
                  onClick={() => setIsOpen(false)}
                  className="btn-sharp w-full inline-flex items-center justify-center gap-2 bg-[#0A4FE0] hover:bg-[#0639A8] text-white font-semibold py-3 px-5 rounded-[10px] shadow-md text-xs sm:text-sm"
                >
                  <FaPhoneAlt size={12} />
                  <span>Start a Conversation</span>
                </Link>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
};

export default Header;
