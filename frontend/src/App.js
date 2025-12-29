import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { io } from 'socket.io-client';
import axios from 'axios';
import toast from 'react-hot-toast';
import Header from './components/Header';
import UploadTab from './components/UploadTab';
import BatchTab from './components/BatchTab';
import HistoryTab from './components/HistoryTab';
import StatsBar from './components/StatsBar';
import './App.css';

const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:5000';
const SOCKET_URL = process.env.REACT_APP_SOCKET_URL || 'http://localhost:5000';

function App() {
  const [activeTab, setActiveTab] = useState('upload');
  const [socket, setSocket] = useState(null);
  const [stats, setStats] = useState({
    totalProcessed: 0,
    avgConfidence: 0,
    totalWords: 0,
    documentsToday: 0
  });
  const [results, setResults] = useState([]);
  const [processingJobs, setProcessingJobs] = useState(new Map());

  useEffect(() => {
    axios.get(`${API_BASE}/api/health`)
      .then(() => {
        console.log('API connection successful');
      })
      .catch((error) => {
        console.error('API connection failed:', error);
        toast.error('Cannot connect to backend server. Make sure it\'s running on port 5000');
      });

    const newSocket = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionAttempts: 5,
      timeout: 20000,
      forceNew: true
    });

    newSocket.on('connect', () => {
      console.log('Connected to server');
      toast.success('Connected to server');
    });

    newSocket.on('connect_error', (error) => {
      console.error('Connection error:', error);
      toast.error('Failed to connect to server. Check if backend is running.');
    });

    newSocket.on('disconnect', (reason) => {
      console.log('Disconnected from server:', reason);
      if (reason === 'io server disconnect') {
        newSocket.connect();
      } else {
        toast.error('Disconnected from server');
      }
    });

    newSocket.on('progress', (data) => {
      setProcessingJobs(prev => {
        const newMap = new Map(prev);
        newMap.set(data.jobId, data);
        return newMap;
      });
    });

    newSocket.on('result', (data) => {
      toast.success('Document processed successfully!');
      setResults(prev => [data, ...prev]);
      setProcessingJobs(prev => {
        const newMap = new Map(prev);
        newMap.delete(data.jobId);
        return newMap;
      });
      fetchStats();
    });

    newSocket.on('error', (data) => {
      toast.error(data.message || 'Processing failed');
      setProcessingJobs(prev => {
        const newMap = new Map(prev);
        newMap.delete(data.jobId);
        return newMap;
      });
    });

    newSocket.on('stats', (data) => {
      setStats(data);
    });

    setSocket(newSocket);
    fetchStats();
    fetchResults();

    return () => {
      newSocket.close();
    };
  }, []);

  const fetchStats = async () => {
    try {
      const response = await axios.get(`${API_BASE}/api/stats`);
      if (response.data.success) {
        setStats(response.data.stats);
      }
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  };

  const fetchResults = async () => {
    try {
      const response = await axios.get(`${API_BASE}/api/results`);
      if (response.data.success) {
        setResults(response.data.results);
      }
    } catch (error) {
      console.error('Error fetching results:', error);
    }
  };

  const tabs = [
    { id: 'upload', label: 'Upload & Process', icon: '📤' },
    { id: 'batch', label: 'Batch Processing', icon: '📦' },
    { id: 'history', label: 'History', icon: '📜' }
  ];

  return (
    <div className="App">
      <Header />
      <StatsBar stats={stats} />
      
      <motion.div
        className="container"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <div className="tabs">
          {tabs.map(tab => (
            <button
              key={tab.id}
              className={`tab ${activeTab === tab.id ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              <span className="tab-icon">{tab.icon}</span>
              {tab.label}
            </button>
          ))}
        </div>

        <div className="tab-content">
          {activeTab === 'upload' && (
            <UploadTab socket={socket} socketId={socket?.id} onResult={fetchResults} />
          )}
          {activeTab === 'batch' && (
            <BatchTab socket={socket} socketId={socket?.id} onResult={fetchResults} />
          )}
          {activeTab === 'history' && (
            <HistoryTab results={results} onRefresh={fetchResults} />
          )}
        </div>
      </motion.div>
    </div>
  );
}

export default App;
