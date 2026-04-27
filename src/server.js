require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();

// Middleware
app.use(cors({
  origin: process.env.NODE_ENV === 'production' ? process.env.FRONTEND_URL : '*',
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Static files
app.use('/admin', express.static(path.join(__dirname, '../public/admin')));
app.use('/user', express.static(path.join(__dirname, '../public/user')));

// API Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/users', require('./routes/users'));
app.use('/api/gameiaat', require('./routes/gameiaat'));
app.use('/api/payments', require('./routes/payments'));

// Redirect root to admin
app.get('/', (req, res) => {
  res.redirect('/admin');
});

// Admin pages
app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/admin/index.html'));
});
app.get('/admin/*', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/admin/index.html'));
});

// User pages
app.get('/user', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/user/index.html'));
});
app.get('/user/*', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/user/index.html'));
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// 404
app.use((req, res) => {
  res.status(404).json({ success: false, message: 'المسار غير موجود' });
});

// Error handler
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ success: false, message: 'خطأ داخلي في الخادم' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 Gameia System running on port ${PORT}`);
  console.log(`📋 Admin panel: http://localhost:${PORT}/admin`);
  console.log(`👤 User panel:  http://localhost:${PORT}/user`);
  console.log(`🔌 API docs:    http://localhost:${PORT}/api`);
});

module.exports = app;
