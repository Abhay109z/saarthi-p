import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import axios from 'axios';
import { RefreshCw, FileText, Calendar } from 'lucide-react';
import toast from 'react-hot-toast';
import ResultCard from './ResultCard';
import './HistoryTab.css';

const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:5000';

const HistoryTab = ({ results, onRefresh }) => {
  const [loading, setLoading] = useState(false);

  const handleRefresh = async () => {
    setLoading(true);
    try {
      await onRefresh();
      toast.success('History refreshed!');
    } catch (error) {
      toast.error('Failed to refresh history');
    } finally {
      setLoading(false);
    }
  };

  if (results.length === 0) {
    return (
      <div className="history-empty">
        <FileText size={64} className="empty-icon" />
        <h3>No History Available</h3>
        <p>Process some documents to see them here</p>
        <button className="btn btn-primary" onClick={handleRefresh} disabled={loading}>
          <RefreshCw size={18} className={loading ? 'spinning' : ''} />
          Refresh
        </button>
      </div>
    );
  }

  return (
    <div className="history-tab">
      <div className="history-header">
        <h3>
          <Calendar size={24} />
          Processing History ({results.length})
        </h3>
        <button className="btn btn-secondary" onClick={handleRefresh} disabled={loading}>
          <RefreshCw size={18} className={loading ? 'spinning' : ''} />
          Refresh
        </button>
      </div>

      <div className="history-list">
        {results.map((result, index) => (
          <motion.div
            key={result.jobId || index}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: index * 0.1 }}
          >
            <ResultCard result={result} />
          </motion.div>
        ))}
      </div>
    </div>
  );
};

export default HistoryTab;

