require('dotenv').config();
const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const placesRouter = require('./routes/places');
const routeRouter = require('./routes/route');
const aiRouter = require('./routes/ai');
const eventsRouter = require('./routes/events');
const searchRouter = require('./routes/search');
const userRouter = require('./routes/user');
const adminRouter = require('./routes/admin');
const coverageRouter = require('./routes/coverage');
const imagesRouter = require('./routes/images');
const { STORAGE_DIR, PUBLIC_URL_PREFIX, ensureDirs } = require('./lib/imageCache');
const { buildEmbeddings } = require('./ai/embeddings');

ensureDirs();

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
app.use('/api/user', userRouter);
app.use('/api/admin', adminRouter);
app.use('/api/coverage', coverageRouter);
app.use('/api/images', imagesRouter);

// Serve cached Gemini-generated place images (local PNG/WebP storage)
app.use(PUBLIC_URL_PREFIX, express.static(STORAGE_DIR, { maxAge: '7d' }));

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

// Production build static serve (client/dist mevcutsa tek sunucudan servis et)
const clientDist = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

// Global error handler
app.use((err, req, res, next) => {
  console.error('[API Error]', err);
  res.status(500).json({ error: 'INTERNAL_SERVER_ERROR', message: 'Sunucu hatası oluştu.' });
});

app.listen(PORT, () => {
  console.log(`\n  TravelSwipe API running at http://localhost:${PORT}`);
  console.log(`  Health check: http://localhost:${PORT}/api/health\n`);

  buildEmbeddings().catch((e) =>
    console.error('[AI/embed] build failed:', e.message)
  );
});
