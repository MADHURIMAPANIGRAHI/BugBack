const Assignment = require('../models/Assignment');
const generateJoinCode = require('../utils/joinCode');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

function toAssignmentDTO(assignment, includeStudentCount = true) {
  const dto = {
    id: assignment._id.toString(),
    facultyId: assignment.facultyId.toString(),
    title: assignment.title,
    description: assignment.description,
    joinCode: assignment.joinCode,
    allowedBugTypes: assignment.allowedBugTypes,
    allowFallback: assignment.allowFallback,
    questionCount: assignment.questionCount || 1,
    createdAt: assignment.createdAt,
  };
  if (includeStudentCount) {
    dto.studentCount = assignment.studentIds.length;
  }
  return dto;
}

// Hide joinCode/allowedBugTypes details students don't need to configure
function toStudentAssignmentDTO(assignment) {
  return {
    id: assignment._id.toString(),
    title: assignment.title,
    description: assignment.description,
    questionCount: assignment.questionCount || 1,
    createdAt: assignment.createdAt,
  };
}

async function createUniqueJoinCode() {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const code = generateJoinCode(8);
    const exists = await Assignment.exists({ joinCode: code });
    if (!exists) return code;
  }
  throw new AppError(500, 'JOIN_CODE_ERROR', 'Could not generate a unique join code');
}

const createAssignment = asyncHandler(async (req, res) => {
  const { title, description, allowedBugTypes, allowFallback, questionCount } = req.body;
  const joinCode = await createUniqueJoinCode();

  const assignment = await Assignment.create({
    facultyId: req.user._id,
    title,
    description,
    joinCode,
    allowedBugTypes,
    allowFallback,
    questionCount,
    studentIds: [],
  });

  res.status(201).json({ assignment: toAssignmentDTO(assignment) });
});

const listAssignments = asyncHandler(async (req, res) => {
  if (req.user.role === 'faculty') {
    const assignments = await Assignment.find({ facultyId: req.user._id }).sort({ createdAt: -1 });
    return res.status(200).json({ assignments: assignments.map((a) => toAssignmentDTO(a)) });
  }

  const assignments = await Assignment.find({ studentIds: req.user._id }).sort({ createdAt: -1 });
  return res.status(200).json({ assignments: assignments.map((a) => toStudentAssignmentDTO(a)) });
});

const updateBugTypes = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { allowedBugTypes, allowFallback, questionCount } = req.body;

  const assignment = await Assignment.findById(id);
  if (!assignment) {
    throw new AppError(404, 'NOT_FOUND', 'Assignment not found');
  }
  if (assignment.facultyId.toString() !== req.user._id.toString()) {
    throw new AppError(403, 'FORBIDDEN', 'You can only update your own assignments');
  }

  assignment.allowedBugTypes = allowedBugTypes;
  if (typeof allowFallback === 'boolean') {
    assignment.allowFallback = allowFallback;
  }
  if (typeof questionCount === 'number') {
    assignment.questionCount = questionCount;
  }
  await assignment.save();

  res.status(200).json({ assignment: toAssignmentDTO(assignment) });
});

const joinAssignment = asyncHandler(async (req, res) => {
  const { joinCode } = req.body;

  // $addToSet prevents adding the same student twice
  const assignment = await Assignment.findOneAndUpdate(
    { joinCode },
    { $addToSet: { studentIds: req.user._id } },
    { new: true }
  );

  if (!assignment) {
    throw new AppError(404, 'INVALID_JOIN_CODE', 'No assignment found with that join code');
  }

  res.status(200).json({ assignment: toStudentAssignmentDTO(assignment) });
});

module.exports = {
  createAssignment,
  listAssignments,
  updateBugTypes,
  joinAssignment,
};
