import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import * as seed from './seedData.js';
import connectMongoDB from '../config/db.js';
import {
  User,
  Course,
  MockTest,
  TestAttempt,
  Enrollment,
  TeacherVideo,
  Note,
  MarqueeItem,
  ExamCategory,
  ContactMessage,
  PaymentSettings,
  Notification
} from '../models/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DB_FILE = path.resolve(__dirname, '../../data.json');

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

      // Check if MongoDB has existing data, otherwise seed it from seedData
      const userCount = await User.countDocuments();
      if (userCount === 0) {
        console.log('🌱 MongoDB database is empty. Seeding initial collections into MongoDB Atlas...');
        
        if (this.data.users?.length) await User.insertMany(this.data.users);
        if (this.data.courses?.length) await Course.insertMany(this.data.courses);
        if (this.data.mockTests?.length) await MockTest.insertMany(this.data.mockTests);
        if (this.data.enrollments?.length) await Enrollment.insertMany(this.data.enrollments);
        if (this.data.teacherVideos?.length) await TeacherVideo.insertMany(this.data.teacherVideos);
        if (this.data.notes?.length) await Note.insertMany(this.data.notes);
        if (this.data.marquee?.length) await MarqueeItem.insertMany(this.data.marquee);
        if (this.data.categories?.length) await ExamCategory.insertMany(this.data.categories);
        if (this.data.paymentSettings) await PaymentSettings.findOneAndUpdate({}, { $set: this.data.paymentSettings }, { upsert: true });

        console.log('✅ Initial seed data migrated to MongoDB Atlas successfully!');
      }

      // Load latest documents from MongoDB
      console.log('🔄 Syncing collections from MongoDB Atlas...');
      const [
        users,
        courses,
        mockTests,
        enrollments,
        testAttempts,
        teacherVideos,
        notes,
        marquee,
        categories,
        contacts,
        paymentSettingsDoc
      ] = await Promise.all([
        User.find({}).lean(),
        Course.find({}).lean(),
        MockTest.find({}).lean(),
        Enrollment.find({}).lean(),
        TestAttempt.find({}).lean(),
        TeacherVideo.find({}).lean(),
        Note.find({}).lean(),
        MarqueeItem.find({}).lean(),
        ExamCategory.find({}).lean(),
        ContactMessage.find({}).lean(),
        PaymentSettings.findOne({}).lean()
      ]);

      if (users.length) this.data.users = users;
      if (courses.length) this.data.courses = courses;
      if (mockTests.length) this.data.mockTests = mockTests;
      if (enrollments.length) this.data.enrollments = enrollments;
      if (testAttempts.length) this.data.testAttempts = testAttempts;
      if (teacherVideos.length) this.data.teacherVideos = teacherVideos;
      if (notes.length) this.data.notes = notes;
      if (marquee.length) this.data.marquee = marquee;
      if (categories.length) this.data.categories = categories;
      if (contacts.length) this.data.contacts = contacts;
      if (paymentSettingsDoc) this.data.paymentSettings = paymentSettingsDoc;

      this.save();
      console.log(`✅ State synchronized with MongoDB Atlas! (${users.length} Users, ${courses.length} Courses, ${mockTests.length} Tests)`);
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
        users: [...seed.mockUsers],
        courses: [...seed.mockCourses],
        mockTests: [...seed.mockTestsData],
        enrollments: [
          {
            id: "enr_1",
            userId: "std_1",
            courseId: "course_1",
            enrolledAt: new Date(2026, 0, 1).toISOString(),
            progress: 42,
            status: "APPROVED",
            studentName: "Ritika Singh",
            studentEmail: "student@gpaacademy.in",
            courseTitle: "UPSC CSAT Paper-II Comprehensive Strategy",
            amount: 199900,
            paymentMethod: "UPI_QR",
            utrNumber: "UPI728391028301"
          },
          {
            id: "enr_2",
            userId: "std_1",
            courseId: "course_2",
            enrolledAt: new Date(2026, 0, 5).toISOString(),
            progress: 18,
            status: "APPROVED",
            studentName: "Ritika Singh",
            studentEmail: "student@gpaacademy.in",
            courseTitle: "Campus Placement Aptitude & Coding Cracker",
            amount: 149900,
            paymentMethod: "UPI_QR",
            utrNumber: "UPI582910394812"
          }
        ],
        paymentSettings: {
          upiId: "gyanprapti@okaxis",
          payeeName: "Gyan Prapti Academy",
          qrImageUrl: "",
          instructions: "Scan QR using any UPI App (GPay, PhonePe, Paytm, BHIM). After payment, enter the 12-digit UTR / Reference ID below for instant admin verification."
        },
        testAttempts: [],
        teacherVideos: [...(seed.teacherAssignedVideos || [])],
        notes: [...(seed.freeNotes || seed.mockNotes || [])],
        marquee: [...(seed.defaultMarqueeItems || [])],
        categories: [...(seed.defaultExamCategories || seed.examCategories || [])],
        contacts: [],
        notifications: [...(seed.mockNotifications || [])]
      };
      this.save();
    } else if (!this.data.notifications || !this.data.notifications.length) {
      this.data.notifications = [...(seed.mockNotifications || [])];
      this.save();
    }

    // Bootstrap password hashes for any legacy seeded accounts missing passwordHash
    if (Array.isArray(this.data.users)) {
      let modified = false;
      this.data.users = this.data.users.map((u) => {
        if (!u.passwordHash) {
          const defaultPass =
            u.role === 'admin'
              ? (process.env.INITIAL_ADMIN_PASSWORD || 'GpaAdmin@2026!')
              : u.role === 'teacher'
              ? (process.env.INITIAL_TEACHER_PASSWORD || 'GpaFaculty@2026!')
              : (process.env.INITIAL_STUDENT_PASSWORD || 'GpaStudent@2026!');
          const salt = crypto.randomBytes(16).toString('hex');
          const derived = crypto.scryptSync(defaultPass, salt, 64).toString('hex');
          modified = true;
          return { ...u, passwordHash: `${salt}:${derived}` };
        }
        return u;
      });
      if (modified) this.save();
    }

    // Connect and sync with MongoDB Atlas
    this.syncFromMongoDB();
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

  // ================= MOCK TESTS =================
  getMockTests() { return this.data.mockTests; }
  getMockTestById(id) { return this.data.mockTests.find(t => t.id === id || t.slug === id); }
  
  addMockTest(test) {
    this.data.mockTests.unshift(test);
    this.save();

    MockTest.create(test).catch(e => console.error('MongoDB MockTest Insert error:', e.message));
    return test;
  }

  updateMockTest(id, patch) {
    const idx = this.data.mockTests.findIndex(t => t.id === id || t.slug === id);
    if (idx !== -1) {
      this.data.mockTests[idx] = { ...this.data.mockTests[idx], ...patch };
      this.save();

      const matchedId = this.data.mockTests[idx].id;
      MockTest.findOneAndUpdate({ $or: [{ id: matchedId }, { id }, { slug: id }] }, { $set: patch }, { new: true })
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
    this.data.testAttempts = this.data.testAttempts.filter(
      a => !(a.testId === attempt.testId && a.studentId === attempt.studentId)
    );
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

  // ================= SETTINGS & CMS =================
  getPaymentSettings() {
    if (!this.data.paymentSettings) {
      this.data.paymentSettings = {
        upiId: "gyanprapti@okaxis",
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

  // ================= CONTACTS =================
  async addContactMessage(msg) {
    const entry = { id: `msg_${Date.now()}`, ...msg, receivedAt: new Date().toISOString() };
    this.data.contacts.unshift(entry);
    this.save();

    try {
      await ContactMessage.create(entry);
    } catch (err) {
      console.error('MongoDB Contact Insert error:', err.message);
    }

    return entry;
  }
  getContactMessages() { return this.data.contacts; }

  // ================= NOTIFICATIONS (MNC ARCHITECTURE) =================
  getNotifications({ role = 'all', userId, category } = {}) {
    if (!this.data.notifications) {
      this.data.notifications = [...(seed.mockNotifications || [])];
      this.save();
    }
    return this.data.notifications.filter(n => {
      // Role / Audience match:
      const matchesAudience = n.targetAudience === 'all' ||
        (role && n.targetAudience === role) ||
        (role === 'admin') || // Admin monitors all alerts
        (userId && (n.targetAudience === userId || n.userId === userId));

      if (!matchesAudience) return false;

      // Category filter:
      if (category && category !== 'all' && n.category !== category) {
        return false;
      }
      return true;
    }).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  createNotification(notif) {
    if (!this.data.notifications) this.data.notifications = [];
    const entry = {
      id: `notif_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      title: notif.title || "New Notification",
      message: notif.message || "",
      category: notif.category || "classes",
      targetAudience: notif.targetAudience || "all",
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

  markAllNotificationsRead(userId, role) {
    if (!this.data.notifications) return 0;
    let count = 0;
    this.data.notifications.forEach(n => {
      const matches = n.targetAudience === 'all' || (role && n.targetAudience === role) || (userId && n.targetAudience === userId) || role === 'admin';
      if (matches) {
        if (!n.readBy) n.readBy = [];
        if (userId && !n.readBy.includes(userId)) {
          n.readBy.push(userId);
          count++;
        }
      }
    });
    this.save();
    if (userId) {
      Notification.updateMany({}, { $addToSet: { readBy: userId } }).catch(e => {});
    }
    return count;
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
