const router = require('express').Router();
const openapi = require('../../docs/openapi');

router.get('/openapi.json', (req, res) => res.json(openapi));
router.use('/auth', require('./auth'));
router.use('/users', require('./users'));
router.use('/courses', require('./courses'));
router.use('/assignments', require('./assignments'));
router.use('/submissions', require('./submissions'));
router.use('/groups', require('./groups'));
router.use('/notifications', require('./notifications'));
router.use('/dashboard', require('./dashboard'));
router.use('/reports', require('./reports'));

module.exports = router;
