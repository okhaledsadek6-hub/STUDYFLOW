const mongoose = require('mongoose');

const assignmentSchema = new mongoose.Schema({
  course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
  title: { type: String, required: true, trim: true, maxlength: 120 },
  description: { type: String, trim: true, maxlength: 4000, default: '' },
  dueDate: { type: Date, required: true },
  maxScore: { type: Number, min: 1, max: 1000, default: 100 },
  reminderSent: { type: Boolean, default: false },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true });

assignmentSchema.index({ course: 1, dueDate: 1 });
assignmentSchema.index({ dueDate: 1, reminderSent: 1 });

module.exports = mongoose.model('Assignment', assignmentSchema);
