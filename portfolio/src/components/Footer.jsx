import React, { useState } from "react";
import { FaGithub, FaLinkedin, FaInstagram, FaArrowRight, FaMapMarkerAlt, FaEnvelope, FaPhoneAlt, FaWhatsapp } from "react-icons/fa";
import { FiCheck } from "react-icons/fi";
import { ChevronDown } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Link } from "react-router-dom";
import BrandLogo from "./BrandLogo";
import { SMOOTH_EASE } from "../utils/motionPresets";

const solutionLinks = [
  { label: "CRM & UI Dashboards", to: "/services" },
  { label: "Landing & E-Commerce", to: "/services" },
  { label: "Python AI Automation", to: "/services" },
  { label: "MERN & PostgreSQL", to: "/services" },
  { label: "Flutter & React Native", to: "/services" },
  { label: "SEO & Core Web Vitals", to: "/services" },
];

const FooterSection = ({ id, title, isOpen, onToggle, children }) => (
  <div className="border-b border-white/15 md:border-b-0">
    {/* Mobile Dropdown Trigger */}
    <button
      type="button"
      onClick={() => onToggle(id)}
      aria-expanded={isOpen}
      className="w-full py-4 flex items-center justify-between text-left md:hidden cursor-pointer"
    >
      <span className="font-semibold text-sm uppercase tracking-wider text-white">
        {title}
      </span>
      <span
        className={`w-8 h-8 rounded-[8px] flex items-center justify-center transition-colors ${
          isOpen ? "bg-white/20 text-white" : "bg-white/10 text-[#CBD5E1]"
        }`}
      >
        <ChevronDown
          size={16}
          className={`transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`}
        />
      </span>
    </button>

    {/* Desktop / Tablet Heading */}
    <h4 className="hidden md:block font-semibold text-sm mb-5 uppercase tracking-wider text-white">
      {title}
    </h4>

    {/* Mobile Animated Dropdown Body */}
    <AnimatePresence initial={false}>
      {isOpen && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.25, ease: SMOOTH_EASE }}
          className="overflow-hidden md:hidden pb-5"
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>

    {/* Tablet / Desktop Static Body */}
    <div className="hidden md:block">{children}</div>
  </div>
);

const Footer = () => {
  const [openModal, setOpenModal] = useState(null);
  const [subscribed, setSubscribed] = useState(false);
  const [emailInput, setEmailInput] = useState("");
  const [openSection, setOpenSection] = useState("solutions");

  const toggleSection = (id) => {
    setOpenSection((prev) => (prev === id ? null : id));
  };

  const handleSubscribe = (e) => {
    e.preventDefault();
    if (emailInput.trim()) {
      setSubscribed(true);
      setEmailInput("");
      setTimeout(() => setSubscribed(false), 4000);
    }
  };

  return (
    <>
      <footer className="bg-[#0639A8] pt-14 sm:pt-20 pb-24 md:pb-12 px-5 md:px-10 lg:px-16 text-white overflow-hidden relative border-t-4 border-[#0A4FE0]">
        
        {/* Subtle Background Lighting */}
        <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-[#0A4FE0]/20 rounded-full blur-[130px] pointer-events-none -translate-y-1/2" />
        <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-black/20 rounded-full blur-[100px] pointer-events-none" />

        <div className="max-w-[1600px] mx-auto relative z-10">
          
          {/* Clean Integrated Horizontal Newsletter & CTA Banner */}
          <div className="bg-white/10 backdrop-blur-xl border border-white/20 rounded-2xl sm:rounded-3xl p-5 sm:p-10 lg:p-12 flex flex-col lg:flex-row items-center justify-between gap-6 sm:gap-8 mb-12 sm:mb-16 shadow-[0_20px_50px_-15px_rgba(0,0,0,0.3)]">
            <div className="max-w-2xl text-center lg:text-left">
              <span className="text-[10px] sm:text-xs uppercase font-semibold tracking-widest text-[#CBD5E1] mb-1.5 sm:mb-2 block">
                Engineering Notes &amp; Updates
              </span>
              <h3 className="text-2xl sm:text-3xl lg:text-4xl font-normal mb-2 sm:mb-3 tracking-[-0.03em]">
                Let&apos;s build something <span className="text-[#CBD5E1]">meaningful together.</span>
              </h3>
              <p className="text-[#CBD5E1] font-normal text-xs sm:text-base lg:text-lg">
                Occasional notes on practical AI workflows, product design, and reliable web engineering.
              </p>
            </div>
            
            <form onSubmit={handleSubscribe} className="w-full lg:w-auto max-w-md lg:max-w-none">
              {/* Clean Sharp Capsule Bar */}
              <div className="relative flex items-center bg-white/15 border border-white/25 rounded-[14px] p-1.5 focus-within:border-white focus-within:bg-white/20 transition-all shadow-inner">
                <input
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="Enter your email address"
                  className="w-full min-w-0 bg-transparent px-3.5 sm:px-4 py-2 sm:py-2.5 text-white placeholder-white/60 focus:outline-none font-normal text-xs sm:text-sm"
                />
                <button
                  type="submit"
                  className="btn-sharp px-4 sm:px-6 py-2.5 sm:py-3 bg-white text-[#0A4FE0] hover:bg-[#F1F5F9] font-semibold text-xs sm:text-sm rounded-[10px] flex items-center justify-center gap-1.5 sm:gap-2 shadow-md cursor-pointer flex-shrink-0"
                >
                  <span className="flex items-center gap-1.5">
                    {subscribed ? (
                      <>
                        <span>Subscribed!</span>
                        <FiCheck size={14} />
                      </>
                    ) : (
                      "Subscribe"
                    )}
                  </span>
                  {!subscribed && <FaArrowRight size={11} />}
                </button>
              </div>
            </form>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8 lg:gap-8 mb-10 sm:mb-14">

            {/* BRAND SUMMARY */}
            <div className="md:col-span-2 pr-0 lg:pr-10 pb-6 md:pb-0 border-b border-white/15 md:border-b-0">
              <Link to="/" className="flex items-center gap-3 mb-5 group cursor-pointer w-fit">
                <div className="w-11 h-11 rounded-[10px] bg-white/15 backdrop-blur-md p-1 flex items-center justify-center border border-white/25 shadow-md group-hover:scale-105 transition-transform duration-300 overflow-hidden">
                  <BrandLogo className="w-full h-full object-cover rounded-[7px]" />
                </div>
                <div className="flex flex-col">
                  <span className="text-2xl sm:text-3xl font-semibold text-white tracking-tight leading-none">
                    WebFlair
                  </span>
                  <span className="text-[10px] uppercase font-medium tracking-[0.18em] text-[#CBD5E1] mt-1">
                    Technologies
                  </span>
                </div>
              </Link>
              
              <p className="text-[#CBD5E1] font-normal text-sm leading-relaxed mb-6 max-w-md">
                A human-led software engineering company in Tiruppur &amp; Coimbatore crafting web platforms, CRM tools, mobile apps, and practical AI solutions for growing teams.
              </p>
              
              {/* Silver Translucent Social Buttons */}
              <div className="flex gap-2.5">
                {[
                  { icon: <FaGithub size={17} />, link: "https://github.com/kavinmm-23EIR047/", label: "GitHub" },
                  { icon: <FaLinkedin size={17} />, link: "https://www.linkedin.com/in/kavin-m-m-710520272/", label: "LinkedIn" },
                  { icon: <FaInstagram size={17} />, link: "https://www.instagram.com/ak_webflair_technologies/", label: "Instagram" },
                  { icon: <FaWhatsapp size={17} />, link: "https://wa.me/919600732162", label: "WhatsApp" },
                ].map((item, i) => (
                  <a
                    key={i}
                    href={item.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={item.label}
                    className="btn-sharp w-10 h-10 rounded-[10px] bg-white/10 hover:bg-white hover:text-[#0A4FE0] flex items-center justify-center border border-white/15 text-white shadow-sm"
                  >
                    {item.icon}
                  </a>
                ))}
              </div>
            </div>

            {/* SOLUTIONS DROPDOWN / COLUMN */}
            <FooterSection
              id="solutions"
              title="Solutions"
              isOpen={openSection === "solutions"}
              onToggle={toggleSection}
            >
              <ul className="space-y-3 text-sm font-medium text-[#CBD5E1]">
                {solutionLinks.map((item) => (
                  <li key={item.label}>
                    <Link to={item.to} className="hover:text-white hover:translate-x-1 inline-block transition-all">
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </FooterSection>

            {/* COMPANY DROPDOWN / COLUMN */}
            <FooterSection
              id="company"
              title="Company"
              isOpen={openSection === "company"}
              onToggle={toggleSection}
            >
              <ul className="space-y-3 text-sm font-medium text-[#CBD5E1]">
                <li>
                  <Link to="/about" className="hover:text-white hover:translate-x-1 inline-block transition-all">
                    About Our Team
                  </Link>
                </li>
                <li>
                  <Link to="/products#olaibooks" className="hover:text-white hover:translate-x-1 inline-block transition-all">
                    Olaibooks Billing POS
                  </Link>
                </li>
                <li>
                  <Link to="/products" className="hover:text-white hover:translate-x-1 inline-block transition-all">
                    Client Work &amp; Products
                  </Link>
                </li>
                <li>
                  <Link to="/services" className="hover:text-white hover:translate-x-1 inline-block transition-all">
                    Services &amp; Stack
                  </Link>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setOpenModal("privacy")}
                    className="hover:text-white hover:translate-x-1 inline-block transition-all cursor-pointer text-left"
                  >
                    Privacy Policy
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setOpenModal("terms")}
                    className="hover:text-white hover:translate-x-1 inline-block transition-all cursor-pointer text-left"
                  >
                    Terms of Service
                  </button>
                </li>
              </ul>
            </FooterSection>

            {/* CONTACT DROPDOWN / COLUMN */}
            <FooterSection
              id="contact"
              title="Contact & Support"
              isOpen={openSection === "contact"}
              onToggle={toggleSection}
            >
              <ul className="space-y-3 text-sm font-medium text-[#CBD5E1]">
                <li className="flex items-start gap-2.5">
                  <FaMapMarkerAlt className="mt-1 text-white flex-shrink-0" size={14} />
                  <span className="text-xs leading-relaxed">
                    Tiruppur &amp; Coimbatore, Kongu region | Chennai, Madurai, Bengaluru, Hyderabad, Mumbai &amp; India
                  </span>
                </li>
                <li>
                  <a href="mailto:akwebflairtechnologies@gmail.com" className="flex items-center gap-2.5 hover:text-white transition-colors text-xs sm:text-sm">
                    <FaEnvelope className="text-white flex-shrink-0" size={14} />
                    <span className="break-all">akwebflairtechnologies@gmail.com</span>
                  </a>
                </li>
                <li>
                  <a href="tel:+919600732162" className="flex items-center gap-2.5 hover:text-white transition-colors tabular-nums">
                    <FaPhoneAlt className="text-white flex-shrink-0" size={13} />
                    <span>+91 96007 32162</span>
                  </a>
                </li>
                <li>
                  <a href="tel:+919363265477" className="flex items-center gap-2.5 hover:text-white transition-colors tabular-nums">
                    <FaPhoneAlt className="text-white flex-shrink-0" size={13} />
                    <span>+91 93632 65477</span>
                  </a>
                </li>
                <li className="pt-1.5">
                  <a
                    href="https://wa.me/919600732162?text=Hi%20AK%20WebFlair%20Technologies%2C%20I%20want%20to%20enquire%20about%20a%20project."
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-sharp inline-flex items-center gap-2 bg-[#25D366] text-white text-xs font-semibold px-4 py-2.5 rounded-[10px] shadow-md hover:bg-[#20ba5a]"
                  >
                    <FaWhatsapp size={15} />
                    <span>WhatsApp Direct Enquiry</span>
                  </a>
                </li>
              </ul>
            </FooterSection>

          </div>

          {/* BOTTOM COPYRIGHT */}
          <div className="pt-6 border-t border-white/15 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-medium text-[#CBD5E1]">
            <div className="text-center sm:text-left">
              © {new Date().getFullYear()} AK WebFlair Technologies. All rights reserved.
            </div>
            <div className="flex items-center gap-6">
              <button onClick={() => setOpenModal("privacy")} className="hover:text-white transition-colors cursor-pointer">
                Privacy
              </button>
              <button onClick={() => setOpenModal("terms")} className="hover:text-white transition-colors cursor-pointer">
                Terms
              </button>
              <Link to="/support" className="hover:text-white transition-colors">
                Support
              </Link>
            </div>
          </div>
        </div>
      </footer>

      {/* POLICY MODAL */}
      <AnimatePresence>
        {openModal && (
          <div className="fixed inset-0 bg-black/70 backdrop-blur-md flex items-center justify-center z-[100] px-4">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-[2.5rem] max-w-lg w-full p-8 sm:p-10 shadow-2xl border border-[#CBD5E1]"
            >
              <h3 className="text-2xl sm:text-3xl font-normal text-[#0F172A] mb-4">
                {openModal === "privacy" ? "Privacy Policy" : "Terms & Conditions"}
              </h3>
              
              <p className="text-[#64748B] text-sm font-normal leading-relaxed mb-8">
                {openModal === "privacy"
                  ? "AK WebFlair Technologies values your privacy. We process client information solely to provide custom software development, AI automation workflows, and technical support. Your data is protected by enterprise-grade encryption and is never sold to third parties."
                  : "By accessing and commissioning services from AK WebFlair Technologies, you agree to our standard software delivery terms, source code ownership milestones, and SLA guarantees for ongoing maintenance."}
              </p>
              
              <button
                onClick={() => setOpenModal(null)}
                className="btn-sharp w-full py-3.5 bg-[#0A4FE0] text-white font-semibold text-sm rounded-[10px] hover:bg-[#0639A8] shadow-md cursor-pointer"
              >
                Close Window
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};

export default Footer;
