const { deepSanitize } = require('../utils/sanitize');

module.exports = (req, res, next) => {
  if (req.body && typeof req.body === 'object') req.body = deepSanitize(req.body);
  next();
};
