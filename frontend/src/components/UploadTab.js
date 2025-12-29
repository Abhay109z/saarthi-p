import React, { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { motion, AnimatePresence } from 'framer-motion';
import axios from 'axios';
import toast from 'react-hot-toast';
import { Upload, FileImage, Settings, Rocket, CheckCircle, XCircle } from 'lucide-react';
import ResultCard from './ResultCard';
import ProgressBar from './ProgressBar';
import './UploadTab.css';

const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:5000';

const UploadTab = ({ socket, socketId, onResult }) => {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [documentType, setDocumentType] = useState('general');
  const [ocrMethod, setOcrMethod] = useState('tesseract');
  const [enhance, setEnhance] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [jobId, setJobId] = useState(null);
  const [progress, setProgress] = useState(null);
  const [result, setResult] = useState(null);

  const onDrop = useCallback((acceptedFiles) => {
    if (acceptedFiles.length > 0) {
      const selectedFile = acceptedFiles[0];
      setFile(selectedFile);
      
      const reader = new FileReader();
      reader.onload = () => {
        setPreview(reader.result);
      };
      reader.readAsDataURL(selectedFile);
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'image/*': ['.jpeg', '.jpg', '.png', '.bmp', '.tiff', '.webp']
    },
    maxFiles: 1
  });

  React.useEffect(() => {
    if (!socket) return;

    const handleProgress = (data) => {
      if (data.jobId === jobId) {
        setProgress(data);
      }
    };

    const handleResult = (data) => {
      if (data.jobId === jobId) {
        setResult(data);
        setProcessing(false);
        setProgress(null);
        onResult();
      }
    };

    const handleError = (data) => {
      if (data.jobId === jobId) {
        setProcessing(false);
        setProgress(null);
        toast.error(data.message || 'Processing failed');
      }
    };

    socket.on('progress', handleProgress);
    socket.on('result', handleResult);
    socket.on('error', handleError);

    return () => {
      socket.off('progress', handleProgress);
      socket.off('result', handleResult);
      socket.off('error', handleError);
    };
  }, [socket, jobId, onResult]);

  const handleProcess = async () => {
    if (!file) {
      toast.error('Please select a file first');
      return;
    }

    setProcessing(true);
    setResult(null);
    setProgress(null);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('documentType', documentType);
      formData.append('ocrMethod', ocrMethod);
      formData.append('enhance', enhance);
      if (socketId) {
        formData.append('socketId', socketId);
      }

      const response = await axios.post(`${API_BASE}/api/upload`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      if (response.data.success) {
        setJobId(response.data.jobId);
        toast.success('Processing started!');
      } else {
        throw new Error(response.data.error || 'Upload failed');
      }
    } catch (error) {
      console.error('Upload error:', error);
      toast.error(error.response?.data?.error || error.message || 'Upload failed');
      setProcessing(false);
    }
  };

  const handleClear = () => {
    setFile(null);
    setPreview(null);
    setResult(null);
    setProgress(null);
    setJobId(null);
    setProcessing(false);
  };

  return (
    <div className="upload-tab">
      <div className="upload-section">
        <div
          {...getRootProps()}
          className={`upload-area ${isDragActive ? 'drag-active' : ''}`}
        >
          <input {...getInputProps()} />
          <motion.div
            animate={{ y: isDragActive ? -10 : 0 }}
            transition={{ duration: 0.2 }}
          >
            <Upload size={64} className="upload-icon" />
          </motion.div>
          <h3>{isDragActive ? 'Drop the file here' : 'Drag & Drop or Click to Upload'}</h3>
          <p>Support for JPG, PNG, BMP, TIFF, WEBP</p>
        </div>

        {preview && (
          <motion.div
            className="file-preview"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
          >
            <h4>Preview</h4>
            <img src={preview} alt="Preview" className="preview-image" />
            <p className="file-info">
              {file.name} ({(file.size / 1024 / 1024).toFixed(2)} MB)
            </p>
          </motion.div>
        )}

        <div className="form-grid">
          <div className="form-group">
            <label>
              <FileImage size={18} />
              Document Type
            </label>
            <select
              value={documentType}
              onChange={(e) => setDocumentType(e.target.value)}
              disabled={processing}
            >
              <option value="general">General Document</option>
              <option value="FIR">FIR (First Information Report)</option>
              <option value="witness_statement">Witness Statement</option>
              <option value="court_order">Court Order</option>
              <option value="field_report">Field Report</option>
            </select>
          </div>

          <div className="form-group">
            <label>
              <Settings size={18} />
              OCR Method
            </label>
            <select
              value={ocrMethod}
              onChange={(e) => setOcrMethod(e.target.value)}
              disabled={processing}
            >
              <option value="tesseract">Tesseract</option>
              <option value="auto">Auto (Best Result)</option>
            </select>
          </div>
        </div>

        <div className="checkbox-group">
          <input
            type="checkbox"
            id="enhance"
            checked={enhance}
            onChange={(e) => setEnhance(e.target.checked)}
            disabled={processing}
          />
          <label htmlFor="enhance">
            Enhance Image (Recommended for better accuracy)
          </label>
        </div>

        <div className="action-buttons">
          <motion.button
            className="btn btn-primary"
            onClick={handleProcess}
            disabled={!file || processing}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            <Rocket size={20} />
            {processing ? 'Processing...' : 'Process Document'}
          </motion.button>
          <motion.button
            className="btn btn-secondary"
            onClick={handleClear}
            disabled={processing}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            <XCircle size={20} />
            Clear
          </motion.button>
        </div>
      </div>

      <AnimatePresence>
        {progress && (
          <motion.div
            className="progress-container"
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
          >
            <ProgressBar progress={progress} />
          </motion.div>
        )}
      </AnimatePresence>

      {result && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <ResultCard result={result} />
        </motion.div>
      )}
    </div>
  );
};

export default UploadTab;
