// Demo JavaScript submission for BugBack (PRD F12)
// Contains clean examples for all 10 supported Bug0 + college-level JS bug types.

function checkPassMark(score, attendance) {
  if (score >= 40 && attendance >= 75) {
    return true;
  }
  return false;
}

function getLastElement(items) {
  if (items.length === 0) {
    return null;
  }
  const lastIndex = items.length - 1;
  return items[lastIndex];
}

function sumScores(scores) {
  let total = 0;
  for (let i = 0; i < scores.length; i++) {
    total = total + scores[i];
  }
  return total;
}

function isAdminUser(role) {
  if (role === 'admin') {
    return true;
  }
  return false;
}

async function fetchStudentGrade(studentId, loadRecord) {
  const record = await loadRecord(studentId);
  if (!record) {
    return 0;
  }
  return record.score;
}

module.exports = {
  checkPassMark,
  getLastElement,
  sumScores,
  isAdminUser,
  fetchStudentGrade,
};
