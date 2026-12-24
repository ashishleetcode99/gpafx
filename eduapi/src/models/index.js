import mongoose from 'mongoose';

const schemaOptions = { strict: false, timestamps: true };

const userSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  role: { type: String, default: 'student' },
  phone: { type: String, default: '' },
  avatar: { type: String, default: '' },
  banned: { type: Boolean, default: false },
  banReason: { type: String, default: '' },
  targetExam: { type: String, default: '' },
  bio: { type: String, default: '' },
  joinedAt: { type: String, default: () => new Date().toISOString() }
}, schemaOptions);

const courseSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  slug: { type: String, required: true, unique: true },
  title: { type: String, required: true },
  description: { type: String, default: '' },
  category: { type: String, default: 'BANKING' },
  level: { type: String, default: 'BEGINNER' },
  price: { type: Number, required: true },
  originalPrice: { type: Number, default: 0 },
  duration: { type: String, default: '' },
  rating: { type: Number, default: 4.9 },
  totalRatings: { type: Number, default: 1 },
  lessons: { type: Number, default: 10 },
  tests: { type: Number, default: 4 },
  instructorId: { type: String, default: 'tch_1' },
  isPublished: { type: Boolean, default: true },
  thumbnailUrl: { type: String, default: '' },
  courseType: { type: String, default: 'TEACHER' }, // TEACHER, or FULL for all teachers' courses together
  approvalStatus: { type: String, default: 'APPROVED' }, // DRAFT, PENDING, APPROVED, REJECTED
  highlights: { type: [String], default: [] },
  createdAt: { type: String, default: () => new Date().toISOString() }
}, schemaOptions);

const mockTestSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  slug: { type: String, required: true },
  title: { type: String, required: true },
  subject: { type: String, required: true },
  duration: { type: Number, default: 120 },
  totalMarks: { type: Number, default: 100 },
  totalQuestions: { type: Number, default: 10 },
  summary: { type: String, default: '' },
  instructions: { type: [String], default: [] },
  batch: { type: String, default: 'All Students' },
  createdBy: { type: String, default: 'tch_1' },
  submissions: { type: Number, default: 0 },
  avgScore: { type: String, default: 'Pending' },
  violationsDetected: { type: Number, default: 0 },
  isPublished: { type: Boolean, default: true },
  startTime: { type: String, default: null },
  endTime: { type: String, default: null },
  proctored: { type: Boolean, default: true },
  shuffleQuestions: { type: Boolean, default: false },
  shuffleOptions: { type: Boolean, default: false },
  holdResults: { type: Boolean, default: false },
  resultsReleased: { type: Boolean, default: true },
  maxAttempts: { type: Number, default: 1 },
  maxWarnings: { type: Number, default: 3 },
  questions: { type: Array, default: [] }
}, schemaOptions);

const testAttemptSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  studentId: { type: String, required: true, index: true },
  testId: { type: String, required: true, index: true },
  testTitle: { type: String, required: true },
  subject: { type: String, default: '' },
  totalQuestions: { type: Number, default: 0 },
  answeredCount: { type: Number, default: 0 },
  correctCount: { type: Number, default: 0 },
  wrongCount: { type: Number, default: 0 },
  unattempted: { type: Number, default: 0 },
  score: { type: Number, default: 0 },
  totalMarks: { type: Number, default: 100 },
  accuracy: { type: Number, default: 0 },
  percentage: { type: Number, default: 0 },
  timeSpent: { type: Number, default: 0 },
  violations: { type: Number, default: 0 },
  terminated: { type: Boolean, default: false },
  selectedAnswers: { type: mongoose.Schema.Types.Mixed, default: {} },
  submittedAt: { type: String, default: () => new Date().toISOString() }
}, schemaOptions);

const enrollmentSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  userId: { type: String, required: true, index: true },
  courseId: { type: String, required: true, index: true },
  enrolledAt: { type: String, default: () => new Date().toISOString() },
  progress: { type: Number, default: 0 },
  status: { type: String, enum: ['PENDING', 'APPROVED', 'REJECTED'], default: 'PENDING' },
  studentName: { type: String, default: '' },
  studentEmail: { type: String, default: '' },
  studentPhone: { type: String, default: '' },
  courseTitle: { type: String, default: '' },
  listPrice: { type: Number, default: 0 },
  discount: { type: Number, default: 0 },
  couponCode: { type: String, default: '' },
  amount: { type: Number, default: 0 },
  paymentMethod: { type: String, default: 'UPI_QR' },
  utrNumber: { type: String, default: '' },
  screenshotUrl: { type: String, default: '' },
  verifiedAt: { type: Date },
  verifiedBy: { type: String, default: '' },
  notes: { type: String, default: '' }
}, schemaOptions);

const couponSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  code: { type: String, required: true, unique: true },
  type: { type: String, enum: ['PERCENT', 'FLAT'], required: true },
  value: { type: Number, required: true }, // percent, or paise for FLAT
  courseIds: { type: [String], default: [] }, // empty = every course
  expiresOn: { type: String, default: null }, // YYYY-MM-DD, last valid day in India
  maxUses: { type: Number, default: null },
  active: { type: Boolean, default: true }
}, schemaOptions);

const paymentSettingsSchema = new mongoose.Schema({
  upiId: { type: String, default: '7819868063@axl' },
  payeeName: { type: String, default: 'Gyan Prapti Academy' },
  qrImageUrl: { type: String, default: '' },
  instructions: { type: String, default: '' }
}, schemaOptions);

const teacherVideoSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  title: { type: String, required: true },
  youtubeUrl: { type: String, required: true },
  batch: { type: String, default: 'All Students' },
  createdBy: { type: String, default: 'tch_1' },
  viewsCount: { type: Number, default: 0 }
}, schemaOptions);

const noteSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  title: { type: String, required: true },
  category: { type: String, default: '' }
}, schemaOptions);

const marqueeSchema = new mongoose.Schema({
  id: { type: String },
  title: { type: String, default: '' },
  text: { type: String, default: '' },
  badge: { type: String, default: '' }
}, schemaOptions);

const examCategorySchema = new mongoose.Schema({
  id: { type: String },
  label: { type: String, default: '' },
  title: { type: String, default: '' },
  description: { type: String, default: '' },
  path: { type: String, default: '' }
}, schemaOptions);

const contactMessageSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  email: { type: String, required: true }
}, schemaOptions);

// Open exam attempts. Kept in MongoDB so a server restart cannot reset a student's clock.
const examSessionSchema = new mongoose.Schema({
  testId: { type: String, required: true },
  studentId: { type: String, required: true },
  startedAt: { type: String, required: true },
  deadlineAt: { type: String, required: true }
}, { ...schemaOptions, minimize: false }).index({ testId: 1, studentId: 1 }, { unique: true });

// The resume is kept here, not on disk: Render wipes its disk on every deploy.
const jobApplicationSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  mobile: { type: String, required: true },
  department: { type: String, required: true },
  designation: { type: String, required: true },
  campus: { type: String, required: true },
  resume: { type: Buffer, required: true }
}, schemaOptions);

const notificationSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  title: { type: String, required: true },
  message: { type: String, required: true },
  category: { type: String, default: 'classes' }, // classes, exams, materials, announcements, system
  targetAudience: { type: String, default: 'all' }, // all, students, teachers, admin
  senderRole: { type: String, default: 'admin' },
  senderName: { type: String, default: 'GPA Central Admin' },
  priority: { type: String, default: 'normal' }, // urgent, high, normal, low
  actionUrl: { type: String, default: '/courses' },
  readBy: { type: [String], default: [] },
  createdAt: { type: String, default: () => new Date().toISOString() }
}, schemaOptions);

const questionBankItemSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  bankId: { type: String, default: 'default_bank', index: true },
  bankTitle: { type: String, default: 'GPA Question Bank' },
  stream: { type: String, default: 'General' },
  subject: { type: String, default: 'General' },
  section: { type: String, default: 'General' },
  text: { type: String, required: true },
  optionA: { type: String, default: '' },
  optionB: { type: String, default: '' },
  optionC: { type: String, default: '' },
  optionD: { type: String, default: '' },
  correct: { type: Number, default: 0 },
  marks: { type: Number, default: 1 },
  negativeMarks: { type: Number, default: 0.25 },
  explanation: { type: String, default: '' },
  textHi: { type: String, default: '' },
  optionAHi: { type: String, default: '' },
  optionBHi: { type: String, default: '' },
  optionCHi: { type: String, default: '' },
  optionDHi: { type: String, default: '' },
  explanationHi: { type: String, default: '' },
  imageUrl: { type: String, default: '' },
  source: { type: String, default: 'manual' },
  createdBy: { type: String, default: 'tch_1' },
  createdByName: { type: String, default: 'Faculty Member' },
  createdByEmail: { type: String, default: '' },
  updatedByName: { type: String, default: 'Faculty Member' },
  createdAt: { type: String, default: () => new Date().toISOString() },
  updatedAt: { type: String, default: () => new Date().toISOString() }
}, schemaOptions);

const examSettingsSchema = new mongoose.Schema({
  teacherCanReleaseResults: { type: Boolean, default: false }
}, schemaOptions);

// One document holds the whole list, so a list the admin has emptied differs from one never saved.
const testimonialListSchema = new mongoose.Schema({
  items: { type: Array, default: [] }
}, schemaOptions);

export const User = mongoose.model('User', userSchema);
export const Course = mongoose.model('Course', courseSchema);
export const MockTest = mongoose.model('MockTest', mockTestSchema);
export const TestAttempt = mongoose.model('TestAttempt', testAttemptSchema);
export const Enrollment = mongoose.model('Enrollment', enrollmentSchema);
export const TeacherVideo = mongoose.model('TeacherVideo', teacherVideoSchema);
export const Note = mongoose.model('Note', noteSchema);
export const MarqueeItem = mongoose.model('MarqueeItem', marqueeSchema);
export const ExamCategory = mongoose.model('ExamCategory', examCategorySchema);
export const ContactMessage = mongoose.model('ContactMessage', contactMessageSchema);
export const ExamSession = mongoose.model('ExamSession', examSessionSchema);
export const JobApplication = mongoose.model('JobApplication', jobApplicationSchema);
export const TestimonialList = mongoose.model('TestimonialList', testimonialListSchema);
export const Coupon = mongoose.model('Coupon', couponSchema);
export const PaymentSettings = mongoose.model('PaymentSettings', paymentSettingsSchema);
export const Notification = mongoose.model('Notification', notificationSchema);
export const QuestionBankItem = mongoose.model('QuestionBankItem', questionBankItemSchema);
export const ExamSettings = mongoose.model('ExamSettings', examSettingsSchema);
