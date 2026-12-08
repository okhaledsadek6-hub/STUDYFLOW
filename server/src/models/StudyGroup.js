const mongoose = require('mongoose');

// members[] gives a second many-to-many relationship (User <-> StudyGroup).
const groupSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  members: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  maxMembers: { type: Number, min: 2, max: 50, default: 6 }
}, { timestamps: true });

groupSchema.index({ members: 1 });

module.exports = mongoose.model('StudyGroup', groupSchema);
