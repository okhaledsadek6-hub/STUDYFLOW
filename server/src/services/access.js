const Course = require('../models/Course');
const Enrollment = require('../models/Enrollment');
const { AppError } = require('../middleware/error');

const canManage = (user, course) => user.role === 'admin' || String(course.owner) === String(user._id);

async function loadCourse(id) {
  const course = await Course.findById(id);
  if (!course) throw new AppError(404, 'Course not found.');
  return course;
}

// Admin, the course owner, or an actively enrolled student may read course content.
async function assertCourseAccess(user, course) {
  if (canManage(user, course)) return;
  if (user.role === 'student' && await Enrollment.exists({ user: user._id, course: course._id, status: 'active' })) return;
  throw new AppError(403, 'You do not have access to this course.');
}

module.exports = { canManage, loadCourse, assertCourseAccess };
