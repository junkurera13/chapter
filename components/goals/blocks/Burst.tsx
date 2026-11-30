"use client";

import { motion } from "framer-motion";

import styles from "./blocks.module.css";

const PARTICLES = Array.from({ length: 12 }, (_, index) => {
  const angle = (index / 12) * Math.PI * 2 + (index % 2 ? 0.2 : -0.1);
  const distance = 46 + (index % 3) * 18;
  return {
    x: Math.cos(angle) * distance,
    y: Math.sin(angle) * distance * 0.8,
    size: 6 + (index % 4) * 2,
    delay: (index % 3) * 0.03,
  };
});

/** Small accent orbs flung outward once. Remount with a new key to replay. */
export default function Burst() {
  return (
    <span className={styles.burst} aria-hidden="true">
      {PARTICLES.map((particle, index) => (
        <motion.span
          key={index}
          className={styles.particle}
          style={{ width: particle.size, height: particle.size }}
          initial={{ x: 0, y: 0, scale: 0.2, opacity: 1 }}
          animate={{ x: particle.x, y: particle.y, scale: 1, opacity: 0 }}
          transition={{ duration: 0.9, delay: particle.delay, ease: [0.16, 1, 0.3, 1] }}
        />
      ))}
    </span>
  );
}
