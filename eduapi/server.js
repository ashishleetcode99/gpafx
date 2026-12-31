import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

// Import route modules
import authRoutes from './src/routes/auth.routes.js';
import courseRoutes from './src/routes/course.routes.js';
import couponRoutes from './src/routes/coupon.routes.js';
import enrollmentRoutes from './src/routes/enrollment.routes.js';
import mockTestRoutes from './src/routes/mockTest.routes.js';
import teacherRoutes from './src/routes/teacher.routes.js';
import notesRoutes from './src/routes/notes.routes.js';
import settingsRoutes from './src/routes/settings.routes.js';
import contactRoutes from './src/routes/contact.routes.js';
import careersRoutes from './src/routes/careers.routes.js';
import testimonialRoutes from './src/routes/testimonial.routes.js';
import notificationRoutes from './src/routes/notification.routes.js';
import { startExpiredAttemptSweep } from './src/data/examGrading.js';
import { db } from './src/data/dbStore.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distPath = path.resolve(__dirname, '../dist');

const envPath = fs.existsSync(path.resolve(__dirname, '.env'))
  ? path.resolve(__dirname, '.env')
  : path.resolve(__dirname, '../.env');
dotenv.config({ path: envPath });

const app = express();
const PORT = process.env.PORT || 5000;

// Security Headers
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
  next();
});

// Middleware
app.use(cors({
  origin: '*', // Allow frontend dev server and any local requests
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Logging middleware
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    if (req.originalUrl.startsWith('/api')) {
      console.log(`[${new Date().toLocaleTimeString()}] ${req.method} ${req.originalUrl} -> ${res.statusCode} (${duration}ms)`);
    }
  });
  next();
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'online',
    service: 'Gyan Prapti Academy API Server (eduapi)',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// The host stops the server when nobody uses it. Until the saved data is loaded after a start,
// teachers and courses look missing, so requests wait for it. `ready` resolves even when MongoDB is down.
app.use('/api', (req, res, next) => { db.ready.then(() => next(), next); });

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/coupons', couponRoutes);
app.use('/api/enrollments', enrollmentRoutes);
app.use('/api/mock-tests', mockTestRoutes);
app.use('/api/teacher', teacherRoutes);
app.use('/api/notes', notesRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/contact', contactRoutes);
app.use('/api/careers', careersRoutes);
app.use('/api/testimonials', testimonialRoutes);
app.use('/api/notifications', notificationRoutes);

// Static frontend serving for production deployment (e.g. Render)
if (fs.existsSync(distPath)) {
  console.log(`📂 Serving production frontend build from ${distPath}`);
  app.use(express.static(distPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) {
      return res.status(404).json({
        success: false,
        message: `API route not found: ${req.method} ${req.originalUrl}`
      });
    }
    res.sendFile(path.join(distPath, 'index.html'));
  });
} else {
  // Root route fallback
  app.get('/', (req, res) => {
    res.json({
      message: 'Welcome to Gyan Prapti Academy (GPA) REST API',
      documentation: '/api/health'
    });
  });

  // 404 handler for unknown routes
  app.use((req, res) => {
    res.status(404).json({
      success: false,
      message: `API route not found: ${req.method} ${req.originalUrl}`
    });
  });
}

// Global error handler
app.use((err, req, res, next) => {
  console.error('Unhandled server error:', err);
  res.status(500).json({
    success: false,
    message: err.message || 'Internal server error'
  });
});

startExpiredAttemptSweep();

// Start server
app.listen(PORT, () => {
  console.log(`
==================================================
🚀 GPA EduAPI Server is live and listening on port ${PORT}
📡 Base URL: http://localhost:${PORT}/api
🩺 Health:   http://localhost:${PORT}/api/health
==================================================
  `);
});

export default app;
