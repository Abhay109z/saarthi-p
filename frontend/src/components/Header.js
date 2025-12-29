import React from 'react';
import { motion } from 'framer-motion';
import './Header.css';

const Header = () => {
  return (
    <motion.div
      className="header"
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
    >
      <div className="header-content">
        <motion.h1
          initial={{ scale: 0.9 }}
          animate={{ scale: 1 }}
          transition={{ duration: 0.5, delay: 0.2 }}
        >
          🇮🇳 Hindi OCR System
        </motion.h1>
        <p>Real-time Document Digitization for Government Records</p>
        <div className="header-badges">
          <span className="badge">⚡ Real-time</span>
          <span className="badge">🎯 High Accuracy</span>
          <span className="badge">🚀 Fast Processing</span>
        </div>
      </div>
    </motion.div>
  );
};

export default Header;

