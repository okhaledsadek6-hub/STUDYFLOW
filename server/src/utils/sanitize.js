const xss = require('xss');

const SKIP_KEYS = new Set(['password', 'currentPassword', 'newPassword']);
const options = { whiteList: {}, stripIgnoreTag: true, stripIgnoreTagBody: ['script', 'style'] };

// Recursively strips HTML/script from every string except password fields.
function deepSanitize(value, key) {
  if (typeof value === 'string') return SKIP_KEYS.has(key) ? value : xss(value, options);
  if (Array.isArray(value)) return value.map(v => deepSanitize(v));
  if (value && typeof value === 'object') {
    const out = {};
    for (const k of Object.keys(value)) out[k] = deepSanitize(value[k], k);
    return out;
  }
  return value;
}

module.exports = { deepSanitize };
