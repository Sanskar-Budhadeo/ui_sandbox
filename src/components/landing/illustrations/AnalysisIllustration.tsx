import { motion } from "framer-motion";

export const AnalysisIllustration = () => {
  return (
    <motion.svg
      width="200"
      height="200"
      viewBox="0 0 200 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.5 }}
    >
      <motion.circle
        cx="100"
        cy="100"
        r="40"
        fill="#F3E8FF"
        stroke="#9333EA"
        strokeWidth="4"
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ duration: 0.5 }}
      />
      <motion.path
        d="M85 100L95 110L115 90"
        stroke="#9333EA"
        strokeWidth="4"
        strokeLinecap="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.5, delay: 0.5 }}
      />
      <motion.circle
        cx="160"
        cy="60"
        r="20"
        fill="#F3E8FF"
        stroke="#9333EA"
        strokeWidth="3"
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ duration: 0.3, delay: 0.8 }}
      />
      <motion.circle
        cx="40"
        cy="140"
        r="20"
        fill="#F3E8FF"
        stroke="#9333EA"
        strokeWidth="3"
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ duration: 0.3, delay: 1 }}
      />
      <motion.path
        d="M140 80L120 100"
        stroke="#9333EA"
        strokeWidth="2"
        strokeDasharray="4 4"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.3, delay: 1.2 }}
      />
      <motion.path
        d="M80 100L60 120"
        stroke="#9333EA"
        strokeWidth="2"
        strokeDasharray="4 4"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.3, delay: 1.4 }}
      />
    </motion.svg>
  );
};