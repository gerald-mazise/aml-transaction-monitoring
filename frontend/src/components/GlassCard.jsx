import { motion } from "framer-motion";

export default function GlassCard({
  children,
  className = "",
  delay = 0,
  hover = true,
  strong = false,
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay, ease: [0.4, 0, 0.2, 1] }}
      className={`${strong ? "glass-strong" : "glass"} rounded-2xl ${
        hover ? "lift" : ""
      } ${className}`}
    >
      {children}
    </motion.div>
  );
}
