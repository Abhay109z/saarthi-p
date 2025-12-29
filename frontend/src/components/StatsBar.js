import React from 'react';
import { motion } from 'framer-motion';
import './StatsBar.css';

const StatsBar = ({ stats }) => {
  const statItems = [
    { label: 'Documents Processed', value: stats.totalProcessed || 0, icon: '📄' },
    { label: 'Avg Confidence', value: `${stats.avgConfidence || 0}%`, icon: '📊' },
    { label: 'Words Extracted', value: stats.totalWords || 0, icon: '📝' },
    { label: 'Today', value: stats.documentsToday || 0, icon: '📅' }
  ];

  return (
    <motion.div
      className="stats-bar"
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.3 }}
    >
      {statItems.map((item, index) => (
        <motion.div
          key={item.label}
          className="stat-item"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.3, delay: 0.4 + index * 0.1 }}
        >
          <span className="stat-icon">{item.icon}</span>
          <span className="stat-value">{item.value}</span>
          <span className="stat-label">{item.label}</span>
        </motion.div>
      ))}
    </motion.div>
  );
};

export default StatsBar;

