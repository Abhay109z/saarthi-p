import React, { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { motion } from 'framer-motion';
import axios from 'axios';
import toast from 'react-hot-toast';
import { Upload, Rocket, FileImage } from 'lucide-react';
import ResultCard from './ResultCard';
import './BatchTab.css';

const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:5000';

const BatchTab = ({ socket, socketId, onResult }) => {
  const [files, setFiles] = useState([]);
  const [processing, setProcessing] = useState(false);
  const [results, setResults] = useState([]);
  const [jobIds, setJobIds] = useState([]);

  const onDrop = useCallback((acceptedFiles) => {
    setFiles(prev => [...prev, ...acceptedFiles]);
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'image/*': ['.jpeg', '.jpg', '.png', '.bmp', '.tiff', '.webp']
    },
    multiple: true
  });

  React.useEffect(() => {
    if (!socket) return;

    const handleResult = (data) => {
      if (jobIds.includes(data.jobId)) {
        setResults(prev => [data, ...prev]);
        onResult();
      }
    };

    socket.on('result', handleResult);

    return () => {
      socket.off('result', handleResult);
    };
  }, [socket, jobIds, onResult]);

  const handleProcess = async () => {
    if (files.length === 0) {
      toast.error('Please select files first');
      return;
    }

    setProcessing(true);
    setResults([]);

    try {
      const formData = new FormData();
      files.forEach(file => {
        formData.append('files', file);
      });
      formData.append('documentType', 'general');
      formData.append('enhance', true);
      formData.append('ocrMethod', 'tesseract');
      if (socketId) {
        formData.append('socketId', socketId);
      }

      const response = await axios.post(`${API_BASE}/api/batch-upload`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      if (response.data.success) {
        setJobIds(response.data.jobIds);
        toast.success(`Processing ${files.length} file(s)...`);
      } else {
        throw new Error(response.data.error || 'Upload failed');
      }
    } catch (error) {
      console.error('Batch upload error:', error);
      toast.error(error.response?.data?.error || error.message || 'Upload failed');
      setProcessing(false);
    }
  };

  const handleClear = () => {
    setFiles([]);
    setResults([]);
    setJobIds([]);
    setProcessing(false);
  };

  return (
    <div className="batch-tab">
      <div className="batch-upload-section">
        <div
          {...getRootProps()}
          className={`upload-area ${isDragActive ? 'drag-active' : ''}`}
        >
          <input {...getInputProps()} />
          <Upload size={64} className="upload-icon" />
          <h3>{isDragActive ? 'Drop files here' : 'Drag & Drop Multiple Files'}</h3>
          <p>Select multiple images to process at once</p>
        </div>

        {files.length > 0 && (
          <motion.div
            className="files-list"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
          >
            <h4>Selected Files ({files.length})</h4>
            <div className="files-grid">
              {files.map((file, index) => (
                <div key={index} className="file-item">
                  <FileImage size={20} />
                  <span>{file.name}</span>
                  <span className="file-size">({(file.size / 1024 / 1024).toFixed(2)} MB)</span>
                </div>
              ))}
            </div>
          </motion.div>
        )}

        <div className="action-buttons">
          <motion.button
            className="btn btn-primary"
            onClick={handleProcess}
            disabled={files.length === 0 || processing}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            <Rocket size={20} />
            {processing ? 'Processing...' : `Process ${files.length} File(s)`}
          </motion.button>
          <motion.button
            className="btn btn-secondary"
            onClick={handleClear}
            disabled={processing}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            Clear
          </motion.button>
        </div>
      </div>

      {results.length > 0 && (
        <div className="batch-results">
          <h3>Results ({results.length})</h3>
          <div className="results-grid">
            {results.map((result, index) => (
              <ResultCard key={result.jobId || index} result={result} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default BatchTab;
