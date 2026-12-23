const LINE_POINTS = 70;
const TYPE_POINTS = 30;
const NEEDS_VIVA_STATUSES = new Set(['wrong', 'skipped', 'timed_out']);

function gradeAttempt({ answerLine, answerType, chosenLine, chosenType, skip = false, timedOut = false }) {
  if (timedOut) {
    return {
      status: 'timed_out',
      score: 0,
      lineCorrect: false,
      typeCorrect: false,
    };
  }

  if (skip) {
    return {
      status: 'skipped',
      score: 0,
      lineCorrect: false,
      typeCorrect: false,
    };
  }

  const lineCorrect = Number(chosenLine) === Number(answerLine);
  const typeCorrect = chosenType === answerType;
  const score = (lineCorrect ? LINE_POINTS : 0) + (typeCorrect ? TYPE_POINTS : 0);

  return {
    status: lineCorrect ? 'correct' : 'wrong',
    score,
    lineCorrect,
    typeCorrect,
  };
}

function isNeedsViva(status) {
  return NEEDS_VIVA_STATUSES.has(status);
}

module.exports = {
  LINE_POINTS,
  TYPE_POINTS,
  NEEDS_VIVA_STATUSES,
  gradeAttempt,
  isNeedsViva,
};
