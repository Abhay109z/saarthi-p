import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs-extra';
import { v4 as uuidv4 } from 'uuid';
import dotenv from 'dotenv';
import sharp from 'sharp';
import Tesseract from 'tesseract.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: process.env.FRONTEND_URL || "http://localhost:3000",
    methods: ["GET", "POST"],
    credentials: true,
    allowedHeaders: ["Content-Type", "Authorization"]
  }
});

const PORT = process.env.PORT || 5000;

app.use(cors({
  origin: process.env.FRONTEND_URL || "http://localhost:3000",
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "socket-id"]
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const uploadsDir = path.join(__dirname, 'uploads');
const processedDir = path.join(__dirname, 'processed');
const resultsDir = path.join(__dirname, 'results');

[uploadsDir, processedDir, resultsDir].forEach(dir => {
  fs.ensureDirSync(dir);
});

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const uniqueName = `${uuidv4()}-${file.originalname}`;
    cb(null, uniqueName);
  }
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|bmp|tiff|webp/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only image files are allowed!'));
    }
  }
});

const activeJobs = new Map();

async function preprocessImage(imagePath, options = {}) {
  const { enhance = true, deskew = true, denoise = true } = options;
  
  try {
    let image = sharp(imagePath);
    const metadata = await image.metadata();
    
    image = image.greyscale();
    
    if (enhance) {
      image = image.normalize();
      image = image.modulate({
        brightness: 1.1,
        saturation: 0,
        hue: 0
      });
    }
    
    if (metadata.width < 1000) {
      const scale = 1000 / metadata.width;
      image = image.resize(Math.round(metadata.width * scale), Math.round(metadata.height * scale), {
        kernel: sharp.kernel.lanczos3
      });
    }
    
    const processedPath = path.join(processedDir, `processed-${path.basename(imagePath)}`);
    await image.toFile(processedPath);
    
    return processedPath;
  } catch (error) {
    console.error('Preprocessing error:', error);
    return imagePath;
  }
}

async function processOCR(imagePath, processedPath, jobId, socketId, options = {}) {
  const { documentType = 'general', ocrMethod = 'tesseract' } = options;
  
  try {
    io.to(socketId).emit('progress', {
      jobId,
      stage: 'preprocessing',
      progress: 20,
      message: 'Preprocessing image...'
    });
    
    const finalImagePath = await preprocessImage(processedPath, options);
    
    io.to(socketId).emit('progress', {
      jobId,
      stage: 'ocr',
      progress: 40,
      message: 'Running OCR...'
    });
    
    const { data: { text, confidence, words } } = await Tesseract.recognize(
      finalImagePath,
      'hin+eng',
      {
        logger: (m) => {
          if (m.status === 'recognizing text') {
            const progress = 40 + (m.progress * 50);
            io.to(socketId).emit('progress', {
              jobId,
              stage: 'ocr',
              progress: Math.round(progress),
              message: `Recognizing text... ${Math.round(m.progress * 100)}%`
            });
          }
        }
      }
    );
    
    const structuredData = extractStructuredData(text, documentType);
    
    const wordCount = words ? words.length : text.split(/\s+/).filter(w => w.length > 0).length;
    
    io.to(socketId).emit('progress', {
      jobId,
      stage: 'complete',
      progress: 100,
      message: 'Processing complete!'
    });
    
    const result = {
      jobId,
      filename: path.basename(imagePath),
      extractedText: text,
      confidence: Math.round(confidence),
      wordCount,
      documentType,
      ocrMethod: 'tesseract',
      structuredData,
      processingTime: Date.now() - activeJobs.get(jobId)?.startTime,
      timestamp: Date.now(),
      imagePath: finalImagePath,
      originalPath: imagePath
    };
    
    const resultPath = path.join(resultsDir, `${jobId}.json`);
    await fs.writeJSON(resultPath, result);
    
    activeJobs.delete(jobId);
    
    io.to(socketId).emit('result', result);
    
    return result;
  } catch (error) {
    console.error('OCR processing error:', error);
    io.to(socketId).emit('error', {
      jobId,
      message: error.message || 'OCR processing failed'
    });
    activeJobs.delete(jobId);
    throw error;
  }
}

function extractStructuredData(text, documentType) {
  const lines = text.split('\n').filter(line => line.trim());
  const structured = {
    rawText: text,
    documentType,
    fields: {}
  };
  
  if (documentType === 'FIR') {
    const keywords = {
      fir_number: ['एफआईआर', 'FIR', 'संख्या', 'number'],
      date: ['दिनांक', 'Date', 'तारीख', 'date'],
      police_station: ['थाना', 'Police Station', 'station'],
      complainant: ['शिकायतकर्ता', 'Complainant', 'complainant']
    };
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].toLowerCase();
      for (const [field, keywords_list] of Object.entries(keywords)) {
        for (const keyword of keywords_list) {
          if (line.includes(keyword.toLowerCase())) {
            if (i + 1 < lines.length) {
              structured.fields[field] = lines[i + 1].trim();
            }
            break;
          }
        }
      }
    }
  }
  
  return structured;
}

io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);
  
  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });
  
  socket.on('get-stats', async () => {
    try {
      const resultFiles = await fs.readdir(resultsDir);
      const results = await Promise.all(
        resultFiles
          .filter(f => f.endsWith('.json'))
          .map(async (file) => {
            const data = await fs.readJSON(path.join(resultsDir, file));
            return data;
          })
      );
      
      const stats = {
        totalProcessed: results.length,
        avgConfidence: results.length > 0
          ? Math.round(results.reduce((sum, r) => sum + (r.confidence || 0), 0) / results.length)
          : 0,
        totalWords: results.reduce((sum, r) => sum + (r.wordCount || 0), 0),
        documentsToday: results.filter(r => {
          const today = new Date();
          const resultDate = new Date(r.timestamp || 0);
          return resultDate.toDateString() === today.toDateString();
        }).length
      };
      
      socket.emit('stats', stats);
    } catch (error) {
      console.error('Error getting stats:', error);
      socket.emit('stats', {
        totalProcessed: 0,
        avgConfidence: 0,
        totalWords: 0,
        documentsToday: 0
      });
    }
  });
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Hindi OCR API is running' });
});

app.get('/api/stats', async (req, res) => {
  try {
    const resultFiles = await fs.readdir(resultsDir);
    const results = await Promise.all(
      resultFiles
        .filter(f => f.endsWith('.json'))
        .map(async (file) => {
          const data = await fs.readJSON(path.join(resultsDir, file));
          return data;
        })
    );
    
    const stats = {
      totalProcessed: results.length,
      avgConfidence: results.length > 0
        ? Math.round(results.reduce((sum, r) => sum + (r.confidence || 0), 0) / results.length)
        : 0,
      totalWords: results.reduce((sum, r) => sum + (r.wordCount || 0), 0),
      documentsToday: results.filter(r => {
        const today = new Date();
        const resultDate = new Date(r.timestamp || 0);
        return resultDate.toDateString() === today.toDateString();
      }).length
    };
    
    res.json({ success: true, stats });
  } catch (error) {
    res.json({
      success: true,
      stats: {
        totalProcessed: 0,
        avgConfidence: 0,
        totalWords: 0,
        documentsToday: 0
      }
    });
  }
});

app.post('/api/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, error: 'No file uploaded' });
    }
    
    const jobId = uuidv4();
    const socketId = req.body.socketId || req.headers['socket-id'];
    const documentType = req.body.documentType || 'general';
    const enhance = req.body.enhance !== 'false';
    const ocrMethod = req.body.ocrMethod || 'tesseract';
    
    activeJobs.set(jobId, {
      startTime: Date.now(),
      filename: req.file.filename,
      socketId
    });
    
    processOCR(
      req.file.path,
      req.file.path,
      jobId,
      socketId,
      { documentType, ocrMethod, enhance }
    ).catch(error => {
      console.error('Background processing error:', error);
    });
    
    res.json({
      success: true,
      jobId,
      message: 'Processing started',
      filename: req.file.originalname
    });
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/batch-upload', upload.array('files', 10), async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ success: false, error: 'No files uploaded' });
    }
    
    const socketId = req.body.socketId || req.headers['socket-id'];
    const documentType = req.body.documentType || 'general';
    const enhance = req.body.enhance !== 'false';
    const ocrMethod = req.body.ocrMethod || 'tesseract';
    
    const jobIds = [];
    
    for (const file of req.files) {
      const jobId = uuidv4();
      jobIds.push(jobId);
      
      activeJobs.set(jobId, {
        startTime: Date.now(),
        filename: file.filename,
        socketId
      });
      
      processOCR(
        file.path,
        file.path,
        jobId,
        socketId,
        { documentType, ocrMethod, enhance }
      ).catch(error => {
        console.error('Background processing error:', error);
      });
    }
    
    res.json({
      success: true,
      jobIds,
      message: `Processing ${req.files.length} file(s)`,
      count: req.files.length
    });
  } catch (error) {
    console.error('Batch upload error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get result by job ID
app.get('/api/results/:jobId', async (req, res) => {
  try {
    const resultPath = path.join(resultsDir, `${req.params.jobId}.json`);
    
    if (await fs.pathExists(resultPath)) {
      const result = await fs.readJSON(resultPath);
      res.json({ success: true, result });
    } else {
      res.status(404).json({ success: false, error: 'Result not found' });
    }
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get all results
app.get('/api/results', async (req, res) => {
  try {
    const resultFiles = await fs.readdir(resultsDir);
    const results = await Promise.all(
      resultFiles
        .filter(f => f.endsWith('.json'))
        .map(async (file) => {
          const data = await fs.readJSON(path.join(resultsDir, file));
          return data;
        })
    );
    
    results.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    
    res.json({ success: true, results, count: results.length });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/export/:jobId', async (req, res) => {
  try {
    const { format = 'json' } = req.query;
    const resultPath = path.join(resultsDir, `${req.params.jobId}.json`);
    
    if (!(await fs.pathExists(resultPath))) {
      return res.status(404).json({ success: false, error: 'Result not found' });
    }
    
    const result = await fs.readJSON(resultPath);
    
    if (format === 'json') {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', `attachment; filename=result-${req.params.jobId}.json`);
      res.json(result);
    } else if (format === 'txt') {
      res.setHeader('Content-Type', 'text/plain');
      res.setHeader('Content-Disposition', `attachment; filename=result-${req.params.jobId}.txt`);
      res.send(result.extractedText || '');
    } else {
      res.status(400).json({ success: false, error: 'Invalid format' });
    }
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

httpServer.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📡 Socket.io ready for real-time connections`);
  console.log(`🌐 API: http://localhost:${PORT}`);
});
