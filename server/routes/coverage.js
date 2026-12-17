const express = require('express');
const router = express.Router();
const store = require('../lib/dataStore');

// GET /api/coverage — 81 il veri kapsama ve kalite raporu
router.get('/', (req, res) => {
  res.json(store.getCoverageReport());
});

module.exports = router;
