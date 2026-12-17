require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

const placesRouter = require('./routes/places');
const routeRouter = require('./routes/route');
const aiRouter = require('./routes/ai');
const eventsRouter = require('./routes/events');
const searchRouter = require('./routes/search');
const coverageRouter = require('./routes/coverage');
const adminRouter = require('./routes/admin');
const { buildEmbeddings } = require('./ai/embeddings');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: '2mb' }));

// API Routes
app.use('/api/places', placesRouter);
app.use('/api/route', routeRouter);
app.use('/api/ai', aiRouter);
app.use('/api/events', eventsRouter);
app.use('/api/search', searchRouter);
app.use('/api/coverage', coverageRouter);
app.use('/api/admin', adminRouter);

// Image search queries (used by client-side enrichPlaces)
app.get('/api/image-queries', (req, res) => {
  res.sendFile(path.join(__dirname, 'data', 'image-queries.json'));
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    message: 'TravelSwipe API is running',
    timestamp: new Date().toISOString(),
  });
});

app.listen(PORT, () => {
  console.log(`\n  TravelSwipe API running at http://localhost:${PORT}`);
  console.log(`  Health check: http://localhost:${PORT}/api/health\n`);

  // Warm up place embeddings in the background (non-blocking)
  buildEmbeddings().catch(e =>
    console.error('[AI/embed] build failed:', e.message)
  );
});
