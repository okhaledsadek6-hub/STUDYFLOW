const mongoose = require('mongoose');
const { SUBMISSION_STATUS } = require('../constants');

const submissionSchema = new mongoose.Schema({
  assignment: { type: mongoose.Schema.Types.ObjectId, ref: 'Assignment', required: true },
  course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  text: { type: String, trim: true, maxlength: 5000, default: '' },
  fileUrl: { type: String },
  fileName: { type: String },
  late: { type: Boolean, default: false },
  status: { type: String, enum: SUBMISSION_STATUS, default: 'submitted' },
  submittedAt: { type: Date, default: Date.now },
  score: { type: Number, min: 0 },
  feedback: { type: String, trim: true, maxlength: 1000 },
  gradedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  gradedAt: { type: Date }
}, { timestamps: true });

submissionSchema.index({ assignment: 1, student: 1 }, { unique: true });
submissionSchema.index({ course: 1, status: 1 });
submissionSchema.index({ student: 1, submittedAt: -1 });

module.exports = mongoose.model('Submission', submissionSchema);
