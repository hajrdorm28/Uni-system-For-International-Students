const router = require('express').Router();
const { z } = require('zod');
const c = require('../controllers/staffController');
const { requireStaff } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

// Every route below is staff-only; student tokens are rejected with 403.
router.use(requireStaff);

const str = (max = 200) => z.string().trim().min(1).max(max);
const opt = (max = 200) => z.string().trim().max(max).optional();
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD.').refine((d) => !Number.isNaN(Date.parse(d)), 'Invalid date.');
const money = z.coerce.number().min(0).max(1e7);
const feesObj = z.object({ enrollment: money.optional(), book: money.optional(), residency: money.optional() }).strict();
const idParam = z.string().trim().regex(/^[A-Za-z0-9_-]{1,40}$/);

const studentFields = {
  fullName: str(120), email: z.string().trim().email().max(200), phone: opt(40), nationality: opt(80),
  passportNumber: z.string().trim().min(5).max(30), dob: date, program: opt(120), faculty: opt(120), fees: feesObj.optional(),
};
const createStudent = z.object({
  ...studentFields,
  id: idParam.optional(), username: z.string().trim().toLowerCase().regex(/^[a-z0-9._-]{3,40}$/).optional(),
  password: z.string().min(8).max(200).optional(), // omitted => first login with date of birth
}).strict();
const updateStudent = z.object({ ...studentFields, password: z.string().min(8).max(200) }).partial().strict();
const importBody = z.object({ students: z.array(createStudent).min(1).max(500) }).strict();

const feeBody = z.preprocess((b) => (b && b.title !== undefined && b.name === undefined ? (({ title, ...rest }) => ({ ...rest, name: title }))(b) : b),
  z.object({ name: str(120), amount: z.coerce.number().positive().max(1e7), due: date.optional().or(z.literal('')) }).strict());

const audience = z.string().trim().regex(/^(student|all|faculty:.{1,120})$/, 'Use "student", "all" or "faculty:<name>".');
const withStudent = (o) => z.object({ audience, studentId: idParam.optional(), ...o }).strict()
  .refine((d) => d.audience !== 'student' || d.studentId, { message: 'studentId is required for a single student.', path: ['studentId'] });
const meetingBody = withStudent({ date, time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM.'), place: str(200), note: opt(1000) });
const announceBody = withStudent({ subject: str(120), body: str(1000) });
const rejectBody = z.object({ reason: str(500) }).strict();
const listQuery = z.object({ q: z.string().trim().max(100).optional(), filter: z.enum(['all', 'pending', 'incomplete', 'done']).optional() });
const docQuery = z.object({ status: z.enum(['pending', 'all']).optional() });

router.get('/overview', c.overview);

router.get('/students', validate(listQuery, 'query'), c.listStudents);
router.post('/students', validate(createStudent), c.createStudent);
router.post('/students/import', validate(importBody), c.importStudents);
router.get('/students/:id', c.getStudent);
router.put('/students/:id', validate(updateStudent), c.updateStudent);
router.post('/students/:id/fees', validate(feeBody), c.addFee);

router.get('/documents', validate(docQuery, 'query'), c.listDocuments);
router.get('/documents/:ref/file', c.downloadDocument);
router.post('/documents/:ref/approve', c.approve);
router.post('/documents/:ref/reject', validate(rejectBody), c.reject);

router.get('/meetings', c.listMeetings);
router.post('/meetings', validate(meetingBody), c.createMeeting);

router.get('/notifications', c.listNotifications);
router.post('/notifications', validate(announceBody), c.sendAnnouncement);

router.get('/reports/fees', c.feesReport);

module.exports = router;
