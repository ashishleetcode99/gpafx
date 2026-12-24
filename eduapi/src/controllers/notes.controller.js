import { db } from '../data/dbStore.js';
import { canManageMaterial, canUseMaterial, courseForMaterial } from '../data/courseAccess.js';

export const getNotes = (req, res) => {
  try {
    const { category, courseId } = req.query;
    const list = db.getNotes(category)
      .filter((n) => canUseMaterial(req.authUser, n) && (!courseId || n.courseId === courseId));
    return res.json({ success: true, count: list.length, data: list });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const createNote = (req, res) => {
  try {
    const { title, subject, category, fileUrl, pages, size, downloadCount } = req.body;
    if (!title || !subject) {
      return res.status(400).json({ success: false, message: "Title and subject are required" });
    }
    const { courseId, error } = courseForMaterial(req.authUser, req.body.courseId);
    if (error) return res.status(400).json({ success: false, message: error });
    if (courseId && !/^https:\/\/[^\s]+$/i.test(fileUrl || '')) {
      return res.status(400).json({ success: false, message: 'Paste a link that starts with https://' });
    }

    const newNote = {
      id: `note_${Date.now()}`,
      title,
      subject,
      category: category || subject,
      pages: pages || 12,
      size: size || "2.4 MB",
      downloadCount: downloadCount || 0,
      fileUrl: fileUrl || "/notes/sample.pdf",
      courseId,
      createdBy: req.authUser.id,
      uploadedAt: new Date().toISOString()
    };

    const saved = db.addNote(newNote);
    return res.status(201).json({ success: true, message: "Note added successfully", data: saved });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const deleteNote = (req, res) => {
  try {
    const note = db.getNotes().find((n) => n.id === req.params.id);
    if (!note) return res.status(404).json({ success: false, message: 'Note not found' });
    // Notes without an owner are the academy's own, so only an admin removes those
    if (req.authUser.role !== 'admin' && !(note.createdBy && canManageMaterial(req.authUser, note))) {
      return res.status(403).json({ success: false, message: 'You can only delete your own notes.' });
    }
    db.deleteNote(note.id);
    return res.json({ success: true, message: 'Note deleted' });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};
