import { db } from '../data/dbStore.js';
import { canManageMaterial, canUseMaterial, courseForMaterial } from '../data/courseAccess.js';
import { youtubeVideoId } from '../data/lectures.js';
import { formatParticipantTelemetry } from './mockTest.controller.js';

export const getVideos = (req, res) => {
  try {
    const { batch, courseId } = req.query;
    const list = db.getTeacherVideos(batch)
      .filter((v) => canUseMaterial(req.authUser, v) && (!courseId || v.courseId === courseId));
    return res.json({ success: true, count: list.length, data: list });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const createVideo = (req, res) => {
  try {
    const { title, youtubeUrl, batch } = req.body;
    if (!title || !youtubeUrl) {
      return res.status(400).json({ success: false, message: "Title and YouTube URL are required" });
    }
    if (!youtubeVideoId(youtubeUrl)) {
      return res.status(400).json({ success: false, message: 'Paste the link of one YouTube video.' });
    }
    const { courseId, error } = courseForMaterial(req.authUser, req.body.courseId);
    if (error) return res.status(400).json({ success: false, message: error });

    const newVideo = {
      id: `vid_${Date.now()}`,
      title,
      youtubeUrl,
      batch: batch || "All Students",
      courseId,
      createdBy: req.authUser.id,
      views: 0,
      publishedAt: new Date().toISOString()
    };

    const saved = db.addTeacherVideo(newVideo);
    return res.status(201).json({
      success: true,
      message: "Video assigned to batch successfully",
      data: saved
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const getSubmissions = (req, res) => {
  try {
    const { testId } = req.query;
    const rawAttempts = testId ? db.getAttemptsByTest(testId) : db.getAttempts();
    const data = rawAttempts.filter((a) => canManageMaterial(req.authUser, db.getMockTestById(a.testId))).map(formatParticipantTelemetry);
    return res.json({ success: true, count: data.length, data });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const getQuestionBank = (req, res) => {
  try {
    const { section, stream, q, bankId } = req.query;
    const items = db.getQuestionBank({ section, stream, q, bankId });
    return res.json({ success: true, count: items.length, data: items });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const addQuestionBankItems = (req, res) => {
  try {
    const { questions, question, stream, subject, section, source, bankId, bankTitle } = req.body || {};
    const list = Array.isArray(questions) ? questions : question ? [question] : [];
    if (list.length === 0) {
      return res.status(400).json({ success: false, message: "At least one question is required to save to Question Bank." });
    }
    const staffUser = db.getUserById(req.authUser?.id) || db.getUserByEmail(req.authUser?.email);
    const saved = db.addQuestionBankItems(list, {
      bankId,
      bankTitle,
      stream,
      subject,
      section,
      source: source || 'excel_import',
      createdBy: req.authUser?.id || staffUser?.id || 'tch_1',
      createdByName: staffUser?.name || req.authUser?.email || 'Faculty Member',
      createdByEmail: staffUser?.email || req.authUser?.email || '',
    });
    return res.status(201).json({
      success: true,
      count: saved.length,
      message: `${saved.length} question(s) permanently saved to Question Bank database.`,
      data: saved,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const deleteQuestionBankItem = (req, res) => {
  try {
    const { questionId } = req.params;
    const deleted = db.deleteQuestionBankItem(questionId);
    if (!deleted) {
      return res.status(404).json({ success: false, message: "Question not found in Question Bank" });
    }
    return res.json({
      success: true,
      message: "Question deleted permanently from Question Bank",
      data: deleted,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};
