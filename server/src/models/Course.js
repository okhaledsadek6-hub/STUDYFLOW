const mongoose = require('mongoose');
const { COURSE_STATUS } = require('../constants');

const courseSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 120 },
  code: { type: String, required: true, unique: true, uppercase: true, trim: true, maxlength: 20 },
  description: { type: String, trim: true, maxlength: 2000, default: '' },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  status: { type: String, enum: COURSE_STATUS, default: 'active' },
  capacity: { type: Number, min: 1, max: 1000, default: 100 }
}, { timestamps: true });

courseSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model('Course', courseSchema);
