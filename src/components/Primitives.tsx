import type { ReactNode } from "react";
import { motion } from "framer-motion";

export const ease = [0.22, 1, 0.36, 1] as const;

export function Container({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`mx-auto w-full max-w-[1560px] px-5 sm:px-8 lg:px-14 2xl:px-20 ${className}`}>
      {children}
    </div>
  );
}

export function SectionLabel({
  number,
  children,
  light = false,
}: {
  number: string;
  children: ReactNode;
  light?: boolean;
}) {
  return (
    <p className={`font-mono text-[12px] font-medium uppercase tracking-[0.18em] ${light ? "text-cream/65" : "text-muted"}`}>
      <span className={light ? "text-coral" : "text-ink"}>{number}</span>
      <span className="mx-3 opacity-50">/</span>
      {children}
    </p>
  );
}

export function Reveal({
  children,
  className = "",
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 32 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.16 }}
      transition={{ duration: 0.8, delay, ease }}
      className={className}
    >
      {children}
    </motion.div>
  );
}