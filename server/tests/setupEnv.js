const os = require('os');
const path = require('path');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_secret_that_is_long_enough_123';
process.env.BCRYPT_ROUNDS = '4';
process.env.RATE_LIMIT_MAX = '100000';
process.env.AUTH_RATE_MAX = '100000';
process.env.UPLOAD_DIR = path.join(os.tmpdir(), 'studyflow-test-uploads');
delete process.env.CLOUDINARY_URL;
delete process.env.SMTP_HOST;
