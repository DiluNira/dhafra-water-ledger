"use client";

import React from "react";
import { motion, type HTMLMotionProps, type Variants } from "framer-motion";

export const MOTION_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const SPRING_TAB = {
  type: "spring" as const,
  stiffness: 380,
  damping: 30,
};

const staggerContainerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.045,
      delayChildren: 0.02,
    },
  },
};

const staggerItemVariants: Variants = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.26,
      ease: MOTION_EASE,
    },
  },
};

interface PageTransitionProps extends HTMLMotionProps<"div"> {
  children: React.ReactNode;
}

/**
 * GPU-composited page entrance transition (opacity + translateY only).
 */
export function PageTransition({
  children,
  className = "",
  ...rest
}: PageTransitionProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.26, ease: MOTION_EASE }}
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

interface StaggerListProps extends HTMLMotionProps<"div"> {
  children: React.ReactNode;
}

/**
 * Container orchestrating 45ms staggered entrance for KPI cards, farm rows, and action tiles.
 */
export function StaggerList({
  children,
  className = "",
  ...rest
}: StaggerListProps) {
  return (
    <motion.div
      variants={staggerContainerVariants}
      initial="hidden"
      animate="visible"
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

interface StaggerItemProps extends HTMLMotionProps<"div"> {
  children: React.ReactNode;
}

export function StaggerItem({
  children,
  className = "",
  ...rest
}: StaggerItemProps) {
  return (
    <motion.div variants={staggerItemVariants} className={className} {...rest}>
      {children}
    </motion.div>
  );
}

interface SlidingTabPillProps {
  layoutId: string;
  className?: string;
}

/**
 * Shared Framer Motion layoutId spring pill indicator for nav tabs, mobile indicators,
 * segmented farm selectors, and hydrological quick toggles.
 */
export function SlidingTabPill({
  layoutId,
  className = "",
}: SlidingTabPillProps) {
  return (
    <motion.span
      layoutId={layoutId}
      transition={SPRING_TAB}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 rounded-xl ${className}`}
    />
  );
}
