import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown } from "lucide-react";
import { FaQuestionCircle, FaArrowRight } from "react-icons/fa";
import { Link } from "react-router-dom";
import { SMOOTH_EASE, SCROLL_VIEWPORT, revealUp } from "../utils/motionPresets";

const faqs = [
  {
    question: "What services does AK WebFlair Technologies provide?",
    answer: "We design and build custom web applications, cross-platform mobile apps, business CRM platforms, e-commerce stores, and practical AI workflows. We support your project from early planning and interface design through cloud launch."
  },
  {
    question: "How do you build custom AI & automation workflows?",
    answer: "We integrate practical AI assistants, document and lead routing, and reliable API connections into your existing tools so your team spends less time on repetitive manual tasks."
  },
  {
    question: "What is the typical timeline for a project?",
    answer: "A focused company website or landing build usually takes 2 to 4 weeks. Custom CRM portals, e-commerce platforms, or multi-step software products typically run in clear 4 to 8 week milestones with regular demos."
  },
  {
    question: "Do you provide ongoing maintenance and support after launch?",
    answer: "Yes. After launch, we stay involved with uptime monitoring, speed improvements, security updates, and responsive support packages tailored to your team."
  },
  {
    question: "Which technologies does your team work with?",
    answer: "Our core stack includes React, Next.js, Node.js, Express, PostgreSQL, MongoDB, Tailwind CSS, Python for automation and AI services, and Flutter / React Native for mobile apps."
  }
];

const FAQ = () => {
  const [activeIndex, setActiveIndex] = useState(0);

  const toggleAccordion = (index) => {
    setActiveIndex(activeIndex === index ? null : index);
  };

  return (
    <section className="py-12 sm:py-16 px-5 md:px-10 lg:px-16 bg-[#F1F5F9] relative overflow-hidden">
      
      {/* Decorative Subtle Aura */}
      <div className="absolute top-0 left-0 w-[550px] h-[550px] bg-[#0A4FE0]/5 rounded-full blur-[120px] pointer-events-none -translate-y-1/2" />
      <div className="absolute bottom-0 right-0 w-[500px] h-[500px] bg-[#CBD5E1]/40 rounded-full blur-[100px] pointer-events-none translate-y-1/2" />

      <div className="w-full max-w-[1500px] mx-auto relative z-10 flex flex-col lg:flex-row gap-12 lg:gap-16 items-start">
        
        {/* Left Header Column (Sticky on Desktop) */}
        <div className="lg:w-5/12 lg:sticky lg:top-32">
          <motion.div {...revealUp(0, 22)}>
            <div className="inline-flex items-center gap-2 bg-white text-[#0A4FE0] text-xs font-semibold px-5 py-2 rounded-full tracking-widest mb-6 uppercase shadow-sm">
              <span className="w-2 h-2 rounded-full bg-[#0A4FE0]" />
              Frequently Asked Questions
            </div>

            <h2 className="text-4xl sm:text-5xl font-normal text-[#0F172A] leading-[1.12] tracking-[-0.03em] mb-5">
              Got Questions? <br />
              <span className="text-[#0A4FE0]">We've Got Answers.</span>
            </h2>

            <p className="text-[#64748B] text-lg font-normal leading-relaxed mb-8">
              Clear answers on how we work, project timelines, technology choices, and ongoing support.
            </p>

            <div className="bg-white rounded-[2.5rem] p-7 shadow-[0_15px_40px_-15px_rgba(15,23,42,0.07)]">
              <p className="text-base font-semibold text-[#0F172A] mb-1">Still have questions?</p>
              <p className="text-sm text-[#64748B] mb-5 font-normal">Talk directly with our team about your goals, scope, and timeline.</p>
              <Link
                to="/support"
                className="btn-sharp group inline-flex items-center gap-2 bg-[#0A4FE0] hover:bg-[#0639A8] text-white font-semibold text-sm px-6 py-3.5 rounded-[10px] border border-[#0A4FE0] shadow-md"
              >
                <span>Contact Our Team</span>
                <FaArrowRight size={12} className="transition-transform duration-200 group-hover:translate-x-1" />
              </Link>
            </div>
          </motion.div>
        </div>

        {/* Right Accordion Column */}
        <div className="lg:w-7/12 w-full space-y-4">
          {faqs.map((faq, index) => {
            const isOpen = activeIndex === index;
            return (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={SCROLL_VIEWPORT}
                transition={{ delay: index * 0.07, duration: 0.45, ease: SMOOTH_EASE }}
                whileHover={{ y: -2, transition: { duration: 0.18 } }}
                className={`rounded-[2rem] transition-all duration-300 overflow-hidden bg-white ${
                  isOpen
                    ? "shadow-[0_20px_50px_-12px_rgba(10,79,224,0.18)]"
                    : "shadow-[0_10px_30px_-12px_rgba(15,23,42,0.05)] hover:shadow-[0_15px_35px_-12px_rgba(15,23,42,0.1)]"
                }`}
              >
                <button
                  className="w-full px-6 sm:px-8 py-6 flex items-center justify-between text-left focus:outline-none cursor-pointer"
                  onClick={() => toggleAccordion(index)}
                  aria-expanded={isOpen}
                >
                  <span
                    className={`text-lg sm:text-xl font-medium pr-6 transition-colors duration-200 ${
                      isOpen ? "text-[#0A4FE0]" : "text-[#0F172A]"
                    }`}
                  >
                    {faq.question}
                  </span>
                  
                  <div
                    className={`flex-shrink-0 w-10 h-10 rounded-[10px] flex items-center justify-center transition-all duration-300 ${
                      isOpen
                        ? "bg-[#0A4FE0] text-white rotate-180 shadow-md"
                        : "bg-[#F1F5F9] text-[#64748B]"
                    }`}
                  >
                    <ChevronDown size={18} strokeWidth={2.5} />
                  </div>
                </button>
                
                <AnimatePresence>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.25, ease: "easeInOut" }}
                    >
                      <div className="px-6 sm:px-8 pb-7 text-base font-normal text-[#64748B] leading-relaxed border-t border-[#F1F5F9] pt-4">
                        {faq.answer}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })}
        </div>

      </div>
    </section>
  );
};

export default FAQ;
