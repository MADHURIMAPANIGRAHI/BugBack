const express = require('express');
const validate = require('../middleware/validate');
const { requireAuth, requireRole } = require('../middleware/auth');
const {
  createAssignmentSchema,
  updateBugTypesSchema,
  joinAssignmentSchema,
} = require('../validators/assignmentValidator');
const {
  createAssignment,
  listAssignments,
  updateBugTypes,
  joinAssignment,
} = require('../controllers/assignmentController');
const { getAssignmentReport } = require('../controllers/reportController');

const router = express.Router();

router.use(requireAuth);

router.post('/', requireRole('faculty'), validate(createAssignmentSchema), createAssignment);
router.get('/', listAssignments);
router.patch('/:id/bug-types', requireRole('faculty'), validate(updateBugTypesSchema), updateBugTypes);
router.get('/:id/report', requireRole('faculty'), getAssignmentReport);
router.post('/join', requireRole('student'), validate(joinAssignmentSchema), joinAssignment);

module.exports = router;
