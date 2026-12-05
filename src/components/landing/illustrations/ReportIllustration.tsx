import { motion } from "framer-motion";

export const ReportIllustration = () => {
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
      <motion.path
        d="M60 40H140C145.523 40 150 44.4772 150 50V150C150 155.523 145.523 160 140 160H60C54.4772 160 50 155.523 50 150V50C50 44.4772 54.4772 40 60 40Z"
        fill="#F3E8FF"
        stroke="#9333EA"
        strokeWidth="4"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 1 }}
      />
      <motion.path
        d="M70 70H130"
        stroke="#9333EA"
        strokeWidth="4"
        strokeLinecap="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ delay: 0.8 }}
      />
      <motion.path
        d="M70 90H110"
        stroke="#9333EA"
        strokeWidth="4"
        strokeLinecap="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ delay: 1 }}
      />
      <motion.path
        d="M70 110H120"
        stroke="#9333EA"
        strokeWidth="4"
        strokeLinecap="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ delay: 1.2 }}
      />
      <motion.circle
        cx="100"
        cy="140"
        r="10"
        fill="#9333EA"
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ delay: 1.4 }}
      />
    </motion.svg>
  );
};