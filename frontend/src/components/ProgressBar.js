import React from 'react';
import { motion } from 'framer-motion';
import { Loader2 } from 'lucide-react';
import './ProgressBar.css';

const ProgressBar = ({ progress }) => {
  const progressValue = progress.progress || 0;
  const stage = progress.stage || 'processing';
  const message = progress.message || 'Processing...';

  const getStageIcon = () => {
    switch (stage) {
      case 'preprocessing':
        return '🖼️';
      case 'ocr':
        return '🔍';
      case 'complete':
        return '✅';
      default:
        return '⚙️';
    }
  };

  return (
    <motion.div
      className="progress-card"
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
    >
      <div className="progress-header">
        <div className="progress-icon">
          {stage === 'complete' ? '✅' : <Loader2 className="spinner" />}
        </div>
        <div className="progress-info">
          <h4>{message}</h4>
          <span className="progress-stage">{getStageIcon()} {stage}</span>
        </div>
        <span className="progress-percentage">{Math.round(progressValue)}%</span>
      </div>
      <div className="progress-bar-container">
        <motion.div
          className="progress-bar-fill"
          initial={{ width: 0 }}
          animate={{ width: `${progressValue}%` }}
          transition={{ duration: 0.3 }}
        />
      </div>
    </motion.div>
  );
};

export default ProgressBar;

