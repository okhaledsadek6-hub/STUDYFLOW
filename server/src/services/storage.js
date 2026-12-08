const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const env = require('../config/env');

// Cloud storage (Cloudinary) when CLOUDINARY_URL is set, otherwise the local uploads folder (development only).
async function save(file) {
  if (process.env.CLOUDINARY_URL) {
    const cloudinary = require('cloudinary').v2;
    const result = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream({ folder: 'studyflow', resource_type: 'auto' },
        (err, r) => (err ? reject(err) : resolve(r)));
      stream.end(file.buffer);
    });
    return { url: result.secure_url, name: file.originalname };
  }
  await fs.promises.mkdir(env.uploadDir, { recursive: true });
  const name = crypto.randomBytes(16).toString('hex') + path.extname(file.originalname).toLowerCase();
  await fs.promises.writeFile(path.join(env.uploadDir, name), file.buffer);
  return { url: `/uploads/${name}`, name: file.originalname };
}

module.exports = { save };
