import React from 'react';
import { motion } from 'framer-motion';
import { Download, Copy, CheckCircle, FileText } from 'lucide-react';
import toast from 'react-hot-toast';
import './ResultCard.css';

const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:5000';

const ResultCard = ({ result }) => {
  const confidence = result.confidence || 0;
  const confidenceClass = confidence >= 70 ? 'high' : confidence >= 50 ? 'medium' : 'low';

  const handleExport = (format) => {
    window.open(`${API_BASE}/api/export/${result.jobId}?format=${format}`, '_blank');
    toast.success(`Exporting as ${format.toUpperCase()}...`);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(result.extractedText || '');
    toast.success('Text copied to clipboard!');
  };

  return (
    <motion.div
      className="result-card"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
    >
      <div className="result-header">
        <div className="result-title">
          <FileText size={24} />
          <span>{result.filename}</span>
        </div>
        <div className="confidence-meter">
          <div className={`confidence-badge ${confidenceClass}`}>
            <CheckCircle size={18} />
            {confidence.toFixed(1)}% Confidence
          </div>
          <div className="meter-bar">
            <div
              className={`meter-fill ${confidenceClass}`}
              style={{ width: `${confidence}%` }}
            />
          </div>
        </div>
      </div>

      <div className="result-stats">
        <div className="stat-box">
          <span className="stat-value">{result.wordCount || 0}</span>
          <span className="stat-label">Words</span>
        </div>
        <div className="stat-box">
          <span className="stat-value">{((result.processingTime || 0) / 1000).toFixed(2)}s</span>
          <span className="stat-label">Processing Time</span>
        </div>
        <div className="stat-box">
          <span className="stat-value">{result.documentType}</span>
          <span className="stat-label">Document Type</span>
        </div>
        <div className="stat-box">
          <span className="stat-value">{result.ocrMethod || 'tesseract'}</span>
          <span className="stat-label">OCR Method</span>
        </div>
      </div>

      <div className="extracted-text">
        {result.extractedText || 'No text extracted'}
      </div>

      <div className="export-buttons">
        <button className="export-btn" onClick={() => handleExport('json')}>
          <Download size={18} />
          JSON
        </button>
        <button className="export-btn" onClick={() => handleExport('txt')}>
          <Download size={18} />
          TXT
        </button>
        <button className="export-btn" onClick={handleCopy}>
          <Copy size={18} />
          Copy Text
        </button>
      </div>
    </motion.div>
  );
};

export default ResultCard;

