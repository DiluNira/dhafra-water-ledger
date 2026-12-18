"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

interface CinematicLoaderProps {
  et0?: number;
}

/**
 * Instant, non-blocking top hairline cerulean-gold progress shimmer bar (~550ms)
 * that signals live hydrological hydration without ever blocking the command deck.
 */
export default function CinematicLoader({ et0: _et0 }: CinematicLoaderProps) {
  void _et0;
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setVisible(false);
    }, 550);

    return () => window.clearTimeout(timer);
  }, []);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          role="progressbar"
          aria-label="Syncing Liwa hydrological telemetry"
          aria-busy="true"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[3px] overflow-hidden bg-transparent"
        >
          <motion.div
            initial={{ scaleX: 0.08 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 0.52, ease: [0.22, 1, 0.36, 1] }}
            style={{ transformOrigin: "left center" }}
            className="relative h-full w-full bg-gradient-to-r from-[#14362B] via-[#1D6FA5] to-[#C4A47C] dark:from-[#184A3B] dark:via-[#2E93D6] dark:to-[#DEC298]"
          >
            <motion.span
              aria-hidden="true"
              initial={{ x: "-100%" }}
              animate={{ x: "180%" }}
              transition={{ duration: 0.55, ease: "easeInOut" }}
              className="absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/75 to-transparent"
            />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
