const router = require('express').Router();
const c = require('../controllers/studentController');
const { requireStudent } = require('../middleware/auth');
const { uploadSingle } = require('../middleware/upload');

// Every route below is student-only; staff tokens are rejected with 403.
router.use(requireStudent);

router.get('/me', c.me);
router.get('/services', c.services);
router.get('/services/:key', c.service); // additional fees: ?feeId=
router.post('/services/:key/document', uploadSingle, c.uploadDocument);
router.get('/services/:key/document', c.downloadDocument);
router.post('/services/:key/paper', c.paper);

router.get('/notifications', c.notificationsList);
router.post('/notifications/read-all', c.markAllRead);

module.exports = router;
