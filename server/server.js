const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const express = require('express');
const cors = require('cors');

const placesRouter = require('./routes/places');
const routeRouter = require('./routes/route');
const aiRouter = require('./routes/ai');
const eventsRouter = require('./routes/events');
const authRouter = require('./routes/auth');
const userRouter = require('./routes/user');
const adminRouter = require('./routes/admin');
const coverageRouter = require('./routes/coverage');
const { buildEmbeddings } = require('./ai/embeddings');

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(cors());
app.use(express.json({ limit: '2mb' }));

// API Routes
app.use('/api/auth', authRouter);
app.use('/api/user', userRouter);
app.use('/api/admin', adminRouter);
app.use('/api/places', placesRouter);
app.use('/api/route', routeRouter);
app.use('/api/ai', aiRouter);
app.use('/api/events', eventsRouter);
app.use('/api/coverage', coverageRouter);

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

// Global error handler
app.use((err, req, res, next) => {
  console.error('[Server Error]', err);
  res.status(500).json({ error: 'Sunucu hatası oluştu.' });
});

app.listen(PORT, () => {
  console.log(`\n  TravelSwipe API running at http://localhost:${PORT}`);
  console.log(`  Health check: http://localhost:${PORT}/api/health\n`);

  // Warm up place embeddings in the background (non-blocking).
  buildEmbeddings().catch(e =>
    console.error('[AI/embed] build failed:', e.message)
  );
});
