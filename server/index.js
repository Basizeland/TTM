import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3001;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'ttm-data.json');

// Middleware
app.use(cors());
app.use(express.json());

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// Initial state structure
const initialState = {
  owners: [],
  fish: [],
  sessions: [],
  mortalityLog: [],
};

// Load data from file
function loadData() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf-8');
      const data = JSON.parse(raw);
      return { ...initialState, ...data };
    }
  } catch (error) {
    console.error('Error loading data:', error);
  }
  return initialState;
}

// Save data to file
function saveData(data) {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
    return true;
  } catch (error) {
    console.error('Error saving data:', error);
    return false;
  }
}

// GET - Retrieve all data
app.get('/api/data', (req, res) => {
  const data = loadData();
  res.json(data);
});

// PUT - Replace all data
app.put('/api/data', (req, res) => {
  const data = req.body;
  if (saveData(data)) {
    res.json({ success: true });
  } else {
    res.status(500).json({ error: 'Failed to save data' });
  }
});

// PATCH - Partial update (merge with existing data)
app.patch('/api/data', (req, res) => {
  const currentData = loadData();
  const newData = { ...currentData, ...req.body };
  if (saveData(newData)) {
    res.json({ success: true, data: newData });
  } else {
    res.status(500).json({ error: 'Failed to save data' });
  }
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`TTM Server running on port ${PORT}`);
  console.log(`Data directory: ${DATA_DIR}`);
});
