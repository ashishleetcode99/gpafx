import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import mongoose from 'mongoose';
import { fileURLToPath } from 'url';
import * as seed from './seedData.js';
import { cleanSavedTitles } from './testTitle.js';
import connectMongoDB from '../config/db.js';
import { configuredPassword, initialPassword, RETIRED_PASSWORDS } from '../config/defaultPasswords.js';
import {
  User,
  Course,
  MockTest,
  TestAttempt,
  ExamSession,
  Enrollment,
  TeacherVideo,
  Note,
  MarqueeItem,
  ExamCategory,
  ContactMessage,
  JobApplication,
  Coupon,
  TestimonialList,
  PaymentSettings,
  Notification,
  QuestionBankItem,
  ExamSettings
} from '../models/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DB_FILE = path.resolve(__dirname, '../../data.json');

const SEEDED_ACCOUNT_IDS = ['adm_1', 'tch_1', 'std_1'];

function hashWithSalt(password, salt) {
  return `${salt}:${crypto.scryptSync(password, salt, 64).toString('hex')}`;
}

const isMongoReady = () => mongoose.connection.readyState === 1;

const newHash = (password) => hashWithSalt(password, crypto.randomBytes(16).toString('hex'));

class DatabaseStore {
  constructor() {
    this.data = null;
    this.mongoConnected = false;
    this.init();
  }

  async syncFromMongoDB() {
    try {
      await connectMongoDB();
      this.mongoConnected = true;

      const stripMeta = (doc) => {
        if (!doc || typeof doc !== 'object') return doc;
        const { _id, __v, ...rest } = doc;
        return rest;
      };

      const seedIfEmpty = async (Model, docs, label) => {
        try {
          if (!Array.isArray(docs) || docs.length === 0) return;
          const count = await Model.countDocuments();
          if (count === 0) {
            await Model.insertMany(docs.map(stripMeta), { ordered: false });
            console.log(`🌱 Seeded ${docs.length} ${label} document(s) into MongoDB Atlas.`);
          }
        } catch (seedErr) {
          console.warn(`⚠️ Partial/deferred seed for ${label}:`, seedErr.message);
        }
      };

      // Idempotent per-collection seed so empty or partially-seeded Atlas DBs recover cleanly
      await Promise.all([
        seedIfEmpty(User, this.data.users, 'users'),
        seedIfEmpty(Course, this.data.courses, 'courses'),
        seedIfEmpty(MockTest, this.data.mockTests, 'mockTests'),
        seedIfEmpty(Enrollment, this.data.enrollments, 'enrollments'),
        seedIfEmpty(TestAttempt, this.data.testAttempts, 'testAttempts'),
        seedIfEmpty(TeacherVideo, this.data.teacherVideos, 'teacherVideos'),
        seedIfEmpty(Note, this.data.notes, 'notes'),
        seedIfEmpty(MarqueeItem, this.data.marquee, 'marquee'),
        seedIfEmpty(ExamCategory, this.data.categories, 'categories'),
        seedIfEmpty(QuestionBankItem, this.data.questionBank, 'questionBank'),
        seedIfEmpty(Notification, this.data.notifications, 'notifications'),
      ]);

      if (this.data.paymentSettings && (await PaymentSettings.countDocuments()) === 0) {
        await PaymentSettings.findOneAndUpdate({}, { $set: stripMeta(this.data.paymentSettings) }, { upsert: true });
      }
      if (this.data.examSettings && (await ExamSettings.countDocuments()) === 0) {
        await ExamSettings.findOneAndUpdate({}, { $set: stripMeta(this.data.examSettings) }, { upsert: true });
      }

      // Load latest documents from MongoDB
      console.log('🔄 Syncing collections from MongoDB Atlas...');
      const [
        users,
        courses,
        mockTests,
        enrollments,
        testAttempts,
        examSessions,
        teacherVideos,
        notes,
        marquee,
        categories,
        contacts,
        paymentSettingsDoc,
        questionBankDocs,
        examSettingsDoc,
        notificationDocs,
        coupons
      ] = await Promise.all([
        User.find({}).lean(),
        Course.find({}).lean(),
        MockTest.find({}).lean(),
        Enrollment.find({}).lean(),
        TestAttempt.find({}).sort({ submittedAt: -1 }).lean(), // newest first, like recordAttempt
        ExamSession.find({}).lean(),
        TeacherVideo.find({}).lean(),
        Note.find({}).lean(),
        MarqueeItem.find({}).lean(),
        ExamCategory.find({}).lean(),
        ContactMessage.find({}).lean(),
        PaymentSettings.findOne({}).lean(),
        QuestionBankItem.find({}).lean(),
        ExamSettings.findOne({}).lean(),
        Notification.find({}).lean(),
        Coupon.find({}).lean()
      ]);

      if (users.length) this.data.users = users.map(stripMeta);
      if (courses.length) this.data.courses = courses.map(stripMeta);
      if (mockTests.length) this.data.mockTests = mockTests.map(stripMeta);
      if (enrollments.length) this.data.enrollments = enrollments.map(stripMeta);
      if (testAttempts.length) this.data.testAttempts = testAttempts.map(stripMeta);
      if (examSessions.length) {
        // Skip a session whose attempt was already submitted but whose delete never reached MongoDB
        this.data.examSessions = examSessions.map(stripMeta).filter(s => !testAttempts.some(a =>
          a.testId === s.testId && a.studentId?.toLowerCase() === s.studentId && a.submittedAt >= s.startedAt));
      }
      if (teacherVideos.length) this.data.teacherVideos = teacherVideos.map(stripMeta);
      if (notes.length) this.data.notes = notes.map(stripMeta);
      if (marquee.length) this.data.marquee = marquee.map(stripMeta);
      if (categories.length) this.data.categories = categories.map(stripMeta);
      if (contacts.length) this.data.contacts = contacts.map(stripMeta);
      if (paymentSettingsDoc) this.data.paymentSettings = stripMeta(paymentSettingsDoc);
      if (questionBankDocs.length) this.data.questionBank = questionBankDocs.map(stripMeta);
      if (examSettingsDoc) this.data.examSettings = { teacherCanReleaseResults: Boolean(examSettingsDoc.teacherCanReleaseResults) };
      if (notificationDocs.length) this.data.notifications = notificationDocs.map(stripMeta);

      if (coupons.length) this.data.coupons = coupons.map(stripMeta);

      cleanSavedTitles(this.data);
      this.save();
      this.replaceRetiredPasswords();
      console.log(`✅ State synchronized with MongoDB Atlas! (${users.length} Users, ${courses.length} Courses, ${mockTests.length} Tests, ${questionBankDocs.length} QB Items)`);
    } catch (err) {
      console.warn('⚠️ MongoDB sync failed or deferred:', err.message);
    }
  }

  init() {
    if (fs.existsSync(DB_FILE)) {
      try {
        const raw = fs.readFileSync(DB_FILE, 'utf8');
        this.data = JSON.parse(raw);
        console.log('📦 Loaded existing local database cache from data.json');
      } catch (err) {
        console.warn('⚠️ Could not parse data.json, re-seeding...', err);
      }
    }

    if (!this.data) {
      console.log('🌱 Seeding fresh database cache from seedData.js');
      this.data = {
        users: [...seed.initialUsers],
        courses: [],
        mockTests: [],
        enrollments: [],
        paymentSettings: {
          upiId: "7819868063@axl",
          payeeName: "Gyan Prapti Academy",
          qrImageUrl: "/images/payment-qr.jpg",
          instructions: "Scan QR using any UPI App (GPay, PhonePe, Paytm, BHIM). After payment, enter the 12-digit UTR / Reference ID below for instant admin verification."
        },
        testAttempts: [],
        examSessions: [],
        questionBank: [],
        teacherVideos: [],
        notes: [...seed.freeNotes],
        marquee: [...seed.defaultMarqueeItems],
        categories: [...seed.defaultExamCategories],
        contacts: [],
        notifications: [],
        testimonials: []
      };
      this.save();
    } else if (!this.data.notifications) {
      this.data.notifications = [];
      this.save();
    }

    // Ensure paymentSettings has default QR image if empty
    if (this.data.paymentSettings && !this.data.paymentSettings.qrImageUrl) {
      this.data.paymentSettings.qrImageUrl = "/images/payment-qr.jpg";
      this.save();
    }

    // Ensure examSessions array exists
    if (!Array.isArray(this.data.examSessions)) {
      this.data.examSessions = [];
      this.save();
    }

    // Bootstrap password hashes for any legacy seeded accounts missing passwordHash
    if (Array.isArray(this.data.users)) {
      let modified = false;
      this.data.users = this.data.users.map((u) => {
        if (!u.passwordHash) {
          modified = true;
          return { ...u, passwordHash: newHash(initialPassword(u.role)) };
        }
        return u;
      });
      if (modified) this.save();
    }
    this.replaceRetiredPasswords();
    cleanSavedTitles(this.data);

    // Connect and sync with MongoDB Atlas
    this.ready = this.syncFromMongoDB();
  }

  // Moves the seeded accounts off the old public passwords once INITIAL_*_PASSWORD is set.
  // Passwords the owner has already changed are left alone.
  replaceRetiredPasswords() {
    for (const id of SEEDED_ACCOUNT_IDS) {
      const user = this.data.users?.find((u) => u.id === id);
      const [salt] = user?.passwordHash?.split(':') || [];
      if (!salt) continue;
      const usesRetired = RETIRED_PASSWORDS.some((p) => hashWithSalt(p, salt) === user.passwordHash);
      if (!usesRetired) continue;
      const replacement = configuredPassword(user.role);
      if (replacement) {
        this.updateUser(id, { passwordHash: newHash(replacement) });
        console.log(`🔐 Replaced the default password of ${id}.`);
      } else if (process.env.NODE_ENV === 'production') {
        console.warn(`⚠️ ${id} cannot sign in: it still has the public default password. Set INITIAL_${user.role.toUpperCase()}_PASSWORD and restart.`);
      }
    }
  }

  save() {
    try {
      fs.writeFileSync(DB_FILE, JSON.stringify(this.data, null, 2), 'utf8');
    } catch (err) {
      console.error('❌ Failed to save data.json:', err);
    }
  }

  // ================= USERS =================
  getUsers() { return this.data.users; }
  getUserById(id) { return this.data.users.find(u => u.id === id || u.email?.toLowerCase() === id?.toLowerCase()); }
  getUserByEmail(email) { return this.data.users.find(u => u.email?.toLowerCase() === email?.toLowerCase()); }
  
  addUser(user) {
    const existingIdx = this.data.users.findIndex(u => u.id === user.id || u.email?.toLowerCase() === user.email?.toLowerCase());
    if (existingIdx !== -1) {
      this.data.users[existingIdx] = { ...this.data.users[existingIdx], ...user };
      this.save();
      User.findOneAndUpdate(
        { $or: [{ id: user.id }, { email: user.email.toLowerCase() }] },
        { $set: user },
        { upsert: true, new: true }
      ).catch(e => console.error('MongoDB User Update error:', e.message));
      return this.data.users[existingIdx];
    }
    this.data.users.unshift(user);
    this.save();

    User.create(user).catch(e => console.error('MongoDB User Insert error:', e.message));
    return user;
  }

  updateUser(id, patch) {
    const idx = this.data.users.findIndex(u => u.id === id || u.email?.toLowerCase() === id?.toLowerCase());
    if (idx !== -1) {
      this.data.users[idx] = { ...this.data.users[idx], ...patch };
      this.save();

      User.findOneAndUpdate(
        { $or: [{ id }, { email: id.toLowerCase() }] },
        { $set: patch },
        { new: true }
      ).catch(e => console.error('MongoDB User Update error:', e.message));

      return this.data.users[idx];
    }
    return null;
  }

  // ================= COURSES =================
  getCourses() { return this.data.courses; }
  getCourseByIdOrSlug(idOrSlug) {
    return this.data.courses.find(c => c.id === idOrSlug || c.slug === idOrSlug);
  }

  addCourse(course) {
    this.data.courses.unshift(course);
    this.save();

    Course.create(course).catch(e => console.error('MongoDB Course Insert error:', e.message));
    return course;
  }

  updateCourse(id, patch) {
    const idx = this.data.courses.findIndex(c => c.id === id);
    if (idx !== -1) {
      this.data.courses[idx] = { ...this.data.courses[idx], ...patch };
      this.save();

      Course.findOneAndUpdate({ id }, { $set: patch }, { new: true })
        .catch(e => console.error('MongoDB Course Update error:', e.message));

      return this.data.courses[idx];
    }
    return null;
  }

  deleteCourse(id) {
    const idx = this.data.courses.findIndex(c => c.id === id);
    if (idx !== -1) {
      const removed = this.data.courses.splice(idx, 1)[0];
      this.save();
      Course.deleteOne({ id }).catch(e => console.error('MongoDB Course Delete error:', e.message));
      return removed;
    }
    return null;
  }

  // ================= ENROLLMENTS =================
  getEnrollments(filter) {
    let list = this.data.enrollments || [];

    if (typeof filter === 'string') {
      const u = filter.trim().toLowerCase();
      list = list.filter(e => e.userId?.toLowerCase() === u || e.studentEmail?.toLowerCase() === u);
    } else if (filter && typeof filter === 'object') {
      if (filter.userId) {
        const u = filter.userId.trim().toLowerCase();
        list = list.filter(e => e.userId?.toLowerCase() === u || e.studentEmail?.toLowerCase() === u);
      }
      if (filter.status && filter.status.toLowerCase() !== 'all') {
        const s = filter.status.trim().toUpperCase();
        list = list.filter(e => (e.status || 'APPROVED').toUpperCase() === s);
      }
      if (filter.courseId && filter.courseId.toLowerCase() !== 'all') {
        const targetCourse = this.getCourseByIdOrSlug(filter.courseId);
        const cid = targetCourse ? targetCourse.id : filter.courseId;
        list = list.filter(e => e.courseId === cid || e.courseId === filter.courseId);
      }
    }

    return list.map(enr => ({
      ...enr,
      status: enr.status || 'APPROVED',
      course: this.getCourseByIdOrSlug(enr.courseId) || null
    }));
  }

  getEnrollmentByStudentAndCourse(userId, courseId) {
    if (!userId || !courseId) return null;
    const targetCourse = this.getCourseByIdOrSlug(courseId);
    const cid = targetCourse ? targetCourse.id : courseId;
    const u = userId.trim().toLowerCase();

    const enr = (this.data.enrollments || []).find(e =>
      (e.userId?.toLowerCase() === u || e.studentEmail?.toLowerCase() === u) &&
      (e.courseId === cid || e.courseId === courseId)
    );

    if (!enr) return null;
    return {
      ...enr,
      status: enr.status || 'APPROVED',
      course: targetCourse || this.getCourseByIdOrSlug(enr.courseId) || null
    };
  }

  addEnrollment(dataOrUserId, courseId) {
    const data = typeof dataOrUserId === 'object'
      ? { ...dataOrUserId }
      : { userId: dataOrUserId, courseId };

    const course = this.getCourseByIdOrSlug(data.courseId);
    const resolvedCourseId = course ? course.id : data.courseId;
    const user = this.getUserById(data.userId || data.studentEmail);

    const enrollmentId = data.id || `enr_${Date.now()}`;
    const newEnr = {
      id: enrollmentId,
      userId: data.userId || (user ? user.id : (data.studentEmail || '')),
      courseId: resolvedCourseId,
      status: data.status || 'PENDING',
      studentName: data.studentName || user?.name || '',
      studentEmail: data.studentEmail || user?.email || (typeof data.userId === 'string' && data.userId.includes('@') ? data.userId : ''),
      studentPhone: data.studentPhone || user?.phone || '',
      courseTitle: data.courseTitle || course?.title || '',
      listPrice: data.listPrice ?? data.amount ?? course?.price ?? 0,
      discount: data.discount || 0,
      couponCode: data.couponCode || '',
      amount: typeof data.amount === 'number' ? data.amount : (course?.price || 0),
      paymentMethod: data.paymentMethod || 'UPI_QR',
      utrNumber: data.utrNumber ? String(data.utrNumber).trim() : '',
      screenshotUrl: data.screenshotUrl || '',
      verifiedAt: data.verifiedAt || null,
      verifiedBy: data.verifiedBy || '',
      notes: data.notes || '',
      progress: data.progress ?? 0,
      enrolledAt: data.enrolledAt || new Date().toISOString()
    };

    // If an enrollment already exists for this student and course, update it
    const existingIdx = this.data.enrollments.findIndex(e =>
      (e.userId?.toLowerCase() === newEnr.userId?.toLowerCase() || 
       (e.studentEmail && e.studentEmail.toLowerCase() === newEnr.studentEmail.toLowerCase())) &&
      (e.courseId === newEnr.courseId)
    );

    if (existingIdx !== -1) {
      newEnr.id = this.data.enrollments[existingIdx].id;
      this.data.enrollments[existingIdx] = {
        ...this.data.enrollments[existingIdx],
        ...newEnr
      };
      this.save();

      Enrollment.findOneAndUpdate(
        { id: newEnr.id },
        { $set: this.data.enrollments[existingIdx] },
        { upsert: true, new: true }
      ).catch(e => console.error('MongoDB Enrollment Update error:', e.message));

      return {
        ...this.data.enrollments[existingIdx],
        course: course || this.getCourseByIdOrSlug(resolvedCourseId) || null
      };
    }

    this.data.enrollments.unshift(newEnr);
    this.save();

    Enrollment.create(newEnr).catch(e => console.error('MongoDB Enrollment Insert error:', e.message));
    return {
      ...newEnr,
      course: course || null
    };
  }

  updateEnrollmentStatus(enrollmentId, status, verifiedBy = '', notes = '') {
    const idx = this.data.enrollments.findIndex(e => e.id === enrollmentId);
    if (idx === -1) return null;

    const patch = {
      status,
      verifiedAt: new Date().toISOString()
    };
    if (verifiedBy) patch.verifiedBy = verifiedBy;
    if (notes !== undefined && notes !== '') patch.notes = notes;

    this.data.enrollments[idx] = {
      ...this.data.enrollments[idx],
      ...patch
    };
    this.save();

    Enrollment.findOneAndUpdate(
      { id: enrollmentId },
      { $set: patch },
      { new: true }
    ).catch(e => console.error('MongoDB Enrollment Status Update error:', e.message));

    return {
      ...this.data.enrollments[idx],
      course: this.getCourseByIdOrSlug(this.data.enrollments[idx].courseId) || null
    };
  }

  // ================= COUPONS =================
  getCoupons() { return this.data.coupons || []; }
  getCouponByCode(code) { return this.getCoupons().find(c => c.code === code); }

  addCoupon(coupon) {
    this.data.coupons = [coupon, ...this.getCoupons()];
    this.save();
    Coupon.create(coupon).catch(e => console.error('MongoDB Coupon Insert error:', e.message));
    return coupon;
  }

  updateCoupon(id, patch) {
    const coupon = this.getCoupons().find(c => c.id === id);
    if (!coupon) return null;
    Object.assign(coupon, patch);
    this.save();
    Coupon.updateOne({ id }, { $set: patch }).catch(e => console.error('MongoDB Coupon Update error:', e.message));
    return coupon;
  }

  // ================= MOCK TESTS =================
  getMockTests() { return this.data.mockTests; }
  // An exact id wins, so one test's slug can never stand in for another test
  getMockTestById(id) { return this.data.mockTests.find(t => t.id === id) || this.data.mockTests.find(t => t.slug === id); }
  
  addMockTest(test) {
    this.data.mockTests.unshift(test);
    this.save();

    MockTest.create(test).catch(e => console.error('MongoDB MockTest Insert error:', e.message));
    return test;
  }

  updateMockTest(id, patch) {
    const idx = this.data.mockTests.indexOf(this.getMockTestById(id)); // the same test the caller was checked against
    if (idx !== -1) {
      this.data.mockTests[idx] = { ...this.data.mockTests[idx], ...patch };
      this.save();

      const matchedId = this.data.mockTests[idx].id;
      MockTest.findOneAndUpdate({ id: matchedId }, { $set: patch }, { new: true })
        .catch(e => console.error('MongoDB MockTest Update error:', e.message));

      return this.data.mockTests[idx];
    }
    return null;
  }

  // ================= ATTEMPTS =================
  getAttempts(studentId) {
    return studentId
      ? this.data.testAttempts.filter(a => a.studentId === studentId || a.studentId === studentId.toLowerCase())
      : this.data.testAttempts;
  }

  getAttemptsByTest(testId) {
    if (!testId) return this.data.testAttempts || [];
    const test = this.getMockTestById(testId);
    const targetId = test ? test.id : testId;
    return (this.data.testAttempts || []).filter(a => a.testId === targetId || a.testId === testId);
  }

  getAttemptByTest(testId, studentId) {
    return this.data.testAttempts.find(a => 
      a.testId === testId && 
      (!studentId || a.studentId === studentId || a.studentId === studentId.toLowerCase())
    );
  }

  recordAttempt(attempt) {
    // Earlier attempts stay: they count towards the attempt limit
    this.data.testAttempts.unshift(attempt);

    const test = this.getMockTestById(attempt.testId);
    if (test) {
      const submissions = (test.submissions || 0) + 1;
      const prevScore = parseFloat(test.avgScore) || 0;
      const newAvg = test.submissions 
        ? ((prevScore * test.submissions) + attempt.score) / submissions
        : attempt.score;
      this.updateMockTest(test.id, {
        submissions,
        avgScore: `${newAvg.toFixed(1)}/${test.totalMarks}`
      });
    }

    this.save();

    TestAttempt.findOneAndUpdate(
      { id: attempt.id },
      { $set: attempt },
      { upsert: true, new: true }
    ).catch(e => console.error('MongoDB TestAttempt Insert error:', e.message));

    return attempt;
  }

  // ================= LIVE CBT EXAM SESSIONS =================
  getExamSession(testId, studentId) {
    if (!Array.isArray(this.data.examSessions)) {
      this.data.examSessions = [];
    }
    const normStudent = String(studentId || '').trim().toLowerCase();
    return this.data.examSessions.find(
      (s) => s.testId === testId && String(s.studentId || '').trim().toLowerCase() === normStudent && s.status === 'IN_PROGRESS'
    ) || null;
  }

  upsertExamSession(session) {
    if (!Array.isArray(this.data.examSessions)) {
      this.data.examSessions = [];
    }
    const normStudent = String(session.studentId || '').trim().toLowerCase();
    const idx = this.data.examSessions.findIndex(
      (s) => s.testId === session.testId && String(s.studentId || '').trim().toLowerCase() === normStudent && s.status === 'IN_PROGRESS'
    );
    const updated = {
      ...(idx !== -1 ? this.data.examSessions[idx] : {}),
      ...session,
      status: session.status || 'IN_PROGRESS',
      lastSyncedAt: new Date().toISOString(),
    };
    if (idx !== -1) {
      this.data.examSessions[idx] = updated;
    } else {
      this.data.examSessions.unshift(updated);
    }
    this.save();

    if (isMongoReady()) {
      ExamSession.findOneAndUpdate({ testId: updated.testId, studentId: normStudent }, { $set: { ...updated, studentId: normStudent } }, { upsert: true })
        .catch(e => console.error('MongoDB ExamSession Update error:', e.message));
    }
    return updated;
  }

  getOpenExamSessions() {
    return (this.data.examSessions || []).filter((s) => s.status === 'IN_PROGRESS');
  }

  /**
   * Takes an open session so that it can be graded once, even when two servers share the
   * database. Returns the newest saved copy, or null when it is not ours to grade.
   */
  async claimExamSession(session) {
    let newest = session;
    if (this.mongoConnected) {
      if (!isMongoReady()) return null; // tried again on the next round
      const { testId, studentId, startedAt } = session;
      const stored = await ExamSession.findOneAndDelete({ testId, studentId: studentId.trim().toLowerCase(), startedAt }).lean();
      if (stored && stored.lastSyncedAt > (session.lastSyncedAt || '')) {
        newest = { ...session, ...stored, studentId };
      } else if (!stored) {
        // Already submitted through another server
        const done = await TestAttempt.exists({ testId, studentId: { $in: [studentId, studentId.toLowerCase()] }, submittedAt: { $gte: startedAt } });
        if (done) newest = null;
      }
    }
    // The student may have submitted or saved while the database was answering
    const current = this.getExamSession(session.testId, session.studentId);
    if (current?.startedAt !== session.startedAt) return null;
    this.data.examSessions = this.data.examSessions.filter((s) => s !== current);
    this.save();
    return newest;
  }

  clearExamSession(testId, studentId) {
    if (!Array.isArray(this.data.examSessions)) return;
    const normStudent = String(studentId || '').trim().toLowerCase();
    this.data.examSessions = this.data.examSessions.filter(
      (s) => !(s.testId === testId && String(s.studentId || '').trim().toLowerCase() === normStudent)
    );
    this.save();

    if (isMongoReady()) {
      ExamSession.deleteOne({ testId, studentId: normStudent })
        .catch(e => console.error('MongoDB ExamSession Delete error:', e.message));
    }
  }

  updateAttempt(attemptId, patch) {
    const idx = this.data.testAttempts.findIndex((a) => a.id === attemptId);
    if (idx === -1) return null;
    this.data.testAttempts[idx] = { ...this.data.testAttempts[idx], ...patch };
    this.save();
    TestAttempt.updateOne({ id: attemptId }, { $set: patch }).catch(e => console.error('MongoDB TestAttempt Update error:', e.message));
    return this.data.testAttempts[idx];
  }

  deleteAttemptById(attemptId) {
    if (!Array.isArray(this.data.testAttempts)) return null;
    const target = this.data.testAttempts.find((a) => a.id === attemptId);
    if (!target) return null;
    this.data.testAttempts = this.data.testAttempts.filter((a) => a.id !== attemptId);

    const test = this.getMockTestById(target.testId);
    if (test) {
      const remaining = this.getAttemptsByTest(test.id);
      const submissions = remaining.length;
      const avg = submissions > 0
        ? `${(remaining.reduce((sum, a) => sum + (Number(a.score) || 0), 0) / submissions).toFixed(1)}/${test.totalMarks}`
        : 'Pending';
      this.updateMockTest(test.id, { submissions, avgScore: avg });
    }

    this.save();
    TestAttempt.deleteOne({ id: attemptId }).catch(e => console.error('MongoDB TestAttempt Delete error:', e.message));
    return target;
  }

  // ================= TEACHER VIDEOS =================
  getTeacherVideos(batch) {
    if (!batch || batch === "All Students") return this.data.teacherVideos;
    return this.data.teacherVideos.filter(v => v.batch === batch);
  }

  addTeacherVideo(video) {
    this.data.teacherVideos.unshift(video);
    this.save();

    TeacherVideo.create(video).catch(e => console.error('MongoDB TeacherVideo Insert error:', e.message));
    return video;
  }

  // ================= NOTES =================
  getNotes(category) {
    if (!category || category.toLowerCase() === "all") return this.data.notes;
    return this.data.notes.filter(n => n.category?.toLowerCase() === category.toLowerCase() || n.subject?.toLowerCase() === category.toLowerCase());
  }

  addNote(note) {
    this.data.notes.unshift(note);
    this.save();

    Note.create(note).catch(e => console.error('MongoDB Note Insert error:', e.message));
    return note;
  }

  // ================= PERMANENT QUESTION BANK =================
  getQuestionBank({ section, stream, q, bankId } = {}) {
    if (!Array.isArray(this.data.questionBank)) {
      this.data.questionBank = [];
    }
    return this.data.questionBank.filter((item) => {
      if (bankId && item.bankId !== bankId) return false;
      if (section && section !== 'All' && String(item.section || '').toLowerCase() !== section.toLowerCase()) return false;
      if (stream && stream !== 'All' && String(item.stream || '').toLowerCase() !== stream.toLowerCase()) return false;
      if (q) {
        const needle = q.toLowerCase();
        const hay = `${item.text || ''} ${item.optionA || ''} ${item.optionB || ''} ${item.optionC || ''} ${item.optionD || ''} ${item.section || ''} ${item.stream || ''} ${item.bankTitle || ''} ${item.createdByName || ''} ${item.createdByEmail || ''}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }

  addQuestionBankItems(items = [], meta = {}) {
    if (!Array.isArray(this.data.questionBank)) {
      this.data.questionBank = [];
    }
    const batchId = meta.bankId || `qb_batch_${Date.now()}`;
    const batchTitle = meta.bankTitle || `${meta.stream || 'GPA'} Question Bank (${new Date().toLocaleDateString('en-IN')})`;
    const nowIso = new Date().toISOString();
    const added = [];
    const sameQuestion = (q) => JSON.stringify([q.text, q.optionA, q.optionB, q.optionC, q.optionD].map((v) => String(v ?? '').trim().toLowerCase()));
    items.forEach((raw, idx) => {
      const text = String(raw.text || raw.question || raw.questionText || '').trim();
      if (!text) return;
      const entry = {
        id: raw.id || `qb_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
        bankId: raw.bankId || batchId,
        bankTitle: raw.bankTitle || batchTitle,
        stream: raw.stream || meta.stream || 'General',
        subject: raw.subject || meta.subject || 'General',
        section: raw.section || raw.sectionName || meta.section || 'General',
        text,
        optionA: raw.optionA || raw.options?.[0] || '',
        optionB: raw.optionB || raw.options?.[1] || '',
        optionC: raw.optionC || raw.options?.[2] || '',
        optionD: raw.optionD || raw.options?.[3] || '',
        correct: typeof raw.correct === 'number' ? raw.correct : (typeof raw.correctAnswer === 'number' ? raw.correctAnswer : (typeof raw.correctOptionIndex === 'number' ? raw.correctOptionIndex : 0)),
        marks: Number(raw.marks) || 1,
        negativeMarks: raw.negativeMarks !== undefined ? Number(raw.negativeMarks) : 0.25,
        explanation: raw.explanation || '',
        textHi: raw.textHi || raw.questionHi || '',
        optionAHi: raw.optionAHi || raw.optionsHi?.[0] || '',
        optionBHi: raw.optionBHi || raw.optionsHi?.[1] || '',
        optionCHi: raw.optionCHi || raw.optionsHi?.[2] || '',
        optionDHi: raw.optionDHi || raw.optionsHi?.[3] || '',
        explanationHi: raw.explanationHi || '',
        imageUrl: raw.imageUrl || '',
        source: raw.source || meta.source || 'manual',
        createdBy: raw.createdBy || meta.createdBy || 'tch_1',
        createdByName: raw.createdByName || meta.createdByName || 'Faculty Member',
        createdByEmail: raw.createdByEmail || meta.createdByEmail || '',
        updatedByName: meta.createdByName || raw.createdByName || 'Faculty Member',
        createdAt: raw.createdAt || nowIso,
        updatedAt: nowIso,
      };
      // A correction names the item it corrects. Otherwise deduplicate only within the same bankId, and
      // compare the options too: "Find the odd one out" is many different questions.
      const named = raw.id ? this.data.questionBank.findIndex((q) => q.id === raw.id) : -1;
      const isOwn = named !== -1 && this.data.questionBank[named].createdBy === meta.createdBy;
      if (named !== -1 && !isOwn) entry.id = `qb_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`;
      const existsIdx = isOwn ? named : this.data.questionBank.findIndex(
        (q) => q.bankId === entry.bankId && q.section === entry.section && sameQuestion(q) === sameQuestion(entry)
      );
      if (existsIdx !== -1) {
        this.data.questionBank[existsIdx] = { ...this.data.questionBank[existsIdx], ...entry, id: this.data.questionBank[existsIdx].id };
        const updatedItem = this.data.questionBank[existsIdx];
        added.push(updatedItem);
        QuestionBankItem.findOneAndUpdate(
          { id: updatedItem.id },
          { $set: updatedItem },
          { upsert: true, new: true }
        ).catch(e => console.error('MongoDB QuestionBank Update error:', e.message));
      } else {
        this.data.questionBank.unshift(entry);
        added.push(entry);
        QuestionBankItem.create(entry).catch(e => console.error('MongoDB QuestionBank Insert error:', e.message));
      }
    });
    this.save();
    return added;
  }

  deleteQuestionBankItem(questionId) {
    if (!Array.isArray(this.data.questionBank)) return null;
    const target = this.data.questionBank.find((q) => q.id === questionId);
    if (!target) return null;
    this.data.questionBank = this.data.questionBank.filter((q) => q.id !== questionId);
    this.save();
    QuestionBankItem.deleteOne({ id: questionId }).catch(e => console.error('MongoDB QuestionBank Delete error:', e.message));
    return target;
  }

  // ================= SETTINGS & CMS =================
  getExamSettings() {
    if (!this.data.examSettings) {
      this.data.examSettings = {
        teacherCanReleaseResults: false,
      };
      this.save();
    }
    return this.data.examSettings;
  }

  updateExamSettings(patch) {
    this.data.examSettings = {
      ...this.getExamSettings(),
      ...patch,
    };
    this.save();
    ExamSettings.findOneAndUpdate(
      {},
      { $set: this.data.examSettings },
      { upsert: true, new: true }
    ).catch(e => console.error('MongoDB ExamSettings Update error:', e.message));
    return this.data.examSettings;
  }

  getPaymentSettings() {
    if (!this.data.paymentSettings) {
      this.data.paymentSettings = {
        upiId: "7819868063@axl",
        payeeName: "Gyan Prapti Academy",
        qrImageUrl: "",
        instructions: "Scan QR using any UPI App (GPay, PhonePe, Paytm, BHIM). After payment, enter the 12-digit UTR / Reference ID below for instant admin verification."
      };
      this.save();
    }
    return this.data.paymentSettings;
  }

  updatePaymentSettings(patch) {
    this.data.paymentSettings = {
      ...this.getPaymentSettings(),
      ...patch
    };
    this.save();

    PaymentSettings.findOneAndUpdate(
      {},
      { $set: this.data.paymentSettings },
      { upsert: true, new: true }
    ).catch(e => console.error('MongoDB PaymentSettings Update error:', e.message));

    return this.data.paymentSettings;
  }

  getMarquee() { return this.data.marquee; }
  setMarquee(items) {
    this.data.marquee = items;
    this.save();

    MarqueeItem.deleteMany({}).then(() => MarqueeItem.insertMany(items))
      .catch(e => console.error('MongoDB Marquee Update error:', e.message));

    return items;
  }

  getCategories() { return this.data.categories; }
  setCategories(items) {
    this.data.categories = items;
    this.save();

    ExamCategory.deleteMany({}).then(() => ExamCategory.insertMany(items))
      .catch(e => console.error('MongoDB Category Update error:', e.message));

    return items;
  }

  // ================= TESTIMONIALS =================
  // MongoDB is read each time, so the homepage always shows the saved list.
  async getTestimonials() {
    await this.ready;
    if (isMongoReady()) {
      const saved = await TestimonialList.findOne({}).lean();
      return saved ? saved.items : [];
    }
    if (process.env.NODE_ENV === 'production') throw new Error('Database is not connected');
    return this.data.testimonials || [];
  }

  /**
   * Saves change(list), one change at a time so that two quick edits cannot undo each other.
   * Returns false when `change` returns null (nothing to change); throws when it was not stored.
   */
  changeTestimonials(change) {
    const run = async () => {
      const items = change(await this.getTestimonials());
      if (!items) return false;
      if (isMongoReady()) {
        await TestimonialList.updateOne({}, { $set: { items } }, { upsert: true });
      } else if (process.env.NODE_ENV === 'production') {
        throw new Error('Database is not connected');
      }
      this.data.testimonials = items;
      this.save();
      return true;
    };
    // The next change runs whether or not the one before it was stored
    this.testimonialChange = (this.testimonialChange || Promise.resolve()).then(run, run);
    return this.testimonialChange;
  }

  // ================= CONTACTS =================
  // Throws when the message could not be stored, so the sender is never told otherwise.
  async addContactMessage(msg) {
    const entry = { id: `msg_${crypto.randomUUID()}`, ...msg, receivedAt: new Date().toISOString() };

    if (isMongoReady()) {
      await ContactMessage.create(entry);
    } else if (process.env.NODE_ENV === 'production') {
      // data.json does not survive a restart on the server
      throw new Error('Database is not connected');
    }

    this.data.contacts.unshift(entry);
    this.save();
    return entry;
  }
  getContactMessages() { return this.data.contacts; }

  // ================= JOB APPLICATIONS =================
  // MongoDB only: resumes are private and must not end up in data.json.
  async addJobApplication(application) {
    if (!isMongoReady()) throw new Error('Database is not connected');
    const entry = { id: `app_${crypto.randomUUID()}`, ...application, receivedAt: new Date().toISOString() };
    await JobApplication.create(entry);
    return entry.id;
  }

  async getJobApplications() {
    if (!isMongoReady()) throw new Error('Database is not connected');
    return JobApplication.find({}, { resume: 0, _id: 0, __v: 0 }).sort({ receivedAt: -1 }).lean();
  }

  async getJobApplicationWithResume(id) {
    if (!isMongoReady()) throw new Error('Database is not connected');
    return JobApplication.findOne({ id });
  }

  deleteNote(id) {
    const idx = this.data.notes.findIndex(n => n.id === id);
    if (idx === -1) return null;
    const [removed] = this.data.notes.splice(idx, 1);
    this.save();
    Note.deleteOne({ id }).catch(e => console.error('MongoDB Note Delete error:', e.message));
    return removed;
  }

  // ================= NOTIFICATIONS (MNC ARCHITECTURE) =================
  getNotifications() {
    if (!this.data.notifications) {
      this.data.notifications = [];
      this.save();
    }
    return [...this.data.notifications].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  createNotification(notif) {
    if (!this.data.notifications) this.data.notifications = [];
    const entry = {
      id: `notif_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      title: notif.title || "New Notification",
      message: notif.message || "",
      category: notif.category || "classes",
      // 'user' reaches only userId; with a courseId, only students of that course
      targetAudience: notif.userId ? 'user' : notif.targetAudience || "all",
      userId: notif.userId || null,
      courseId: notif.courseId || null,
      senderRole: notif.senderRole || "admin",
      senderName: notif.senderName || "GPA Official",
      priority: notif.priority || "normal",
      actionUrl: notif.actionUrl || "/courses",
      readBy: [],
      createdAt: new Date().toISOString()
    };
    this.data.notifications.unshift(entry);
    this.save();

    Notification.create(entry).catch(e => console.error('MongoDB Notification Insert error:', e.message));
    return entry;
  }

  markNotificationRead(id, userId) {
    if (!this.data.notifications) return null;
    const notif = this.data.notifications.find(n => n.id === id);
    if (notif) {
      if (!notif.readBy) notif.readBy = [];
      if (userId && !notif.readBy.includes(userId)) {
        notif.readBy.push(userId);
        this.save();
        Notification.findOneAndUpdate({ id }, { $addToSet: { readBy: userId } }).catch(e => {});
      }
    }
    return notif;
  }

  markAllNotificationsRead(userId, ids) {
    const unread = this.getNotifications().filter(n => ids.includes(n.id) && !n.readBy?.includes(userId));
    unread.forEach(n => { n.readBy = [...(n.readBy || []), userId]; });
    this.save();
    Notification.updateMany({ id: { $in: unread.map(n => n.id) } }, { $addToSet: { readBy: userId } })
      .catch(e => console.error('MongoDB Notification Update error:', e.message));
    return unread.length;
  }

  deleteNotification(id) {
    if (!this.data.notifications) return false;
    const initialLen = this.data.notifications.length;
    this.data.notifications = this.data.notifications.filter(n => n.id !== id);
    this.save();
    Notification.deleteOne({ id }).catch(e => {});
    return this.data.notifications.length < initialLen;
  }
}

export const db = new DatabaseStore();
