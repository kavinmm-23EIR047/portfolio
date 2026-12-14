import { motion as Motion, useScroll, useSpring } from "framer-motion";

const ScrollProgressBar = () => {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 28,
    restDelta: 0.001,
  });

  return (
    <Motion.div
      aria-hidden="true"
      style={{ scaleX }}
      className="fixed top-0 left-0 right-0 h-[3px] origin-left z-[60] pointer-events-none bg-gradient-to-r from-[#38BDF8] via-[#FFFFFF] to-[#60A5FA] shadow-[0_0_12px_rgba(56,189,248,0.65)]"
    />
  );
};

export default ScrollProgressBar;
