const {
  gradeAttempt,
  isNeedsViva,
  LINE_POINTS,
  TYPE_POINTS,
} = require('../../src/services/gradingService');

describe('gradingService', () => {
  test('correct line and correct type scores 100 and status correct', () => {
    const result = gradeAttempt({
      answerLine: 4,
      answerType: 'logical',
      chosenLine: 4,
      chosenType: 'logical',
    });
    expect(result).toEqual({ status: 'correct', score: 100, lineCorrect: true, typeCorrect: true });
  });

  test('correct line with wrong type scores 70 and status correct (not needs viva)', () => {
    const result = gradeAttempt({
      answerLine: 4,
      answerType: 'logical',
      chosenLine: 4,
      chosenType: 'syntax',
    });
    expect(result).toEqual({ status: 'correct', score: 70, lineCorrect: true, typeCorrect: false });
  });

  test('wrong line with correct type scores 30 and status wrong', () => {
    const result = gradeAttempt({
      answerLine: 5,
      answerType: 'logical',
      chosenLine: 2,
      chosenType: 'logical',
    });
    expect(result).toEqual({ status: 'wrong', score: 30, lineCorrect: false, typeCorrect: true });
  });

  test('wrong line and wrong type scores 0 and status wrong', () => {
    const result = gradeAttempt({
      answerLine: 5,
      answerType: 'logical',
      chosenLine: 2,
      chosenType: 'data',
    });
    expect(result).toEqual({ status: 'wrong', score: 0, lineCorrect: false, typeCorrect: false });
  });

  test('skip scores 0 and status skipped', () => {
    const result = gradeAttempt({
      answerLine: 5,
      answerType: 'logical',
      skip: true,
    });
    expect(result).toEqual({ status: 'skipped', score: 0, lineCorrect: false, typeCorrect: false });
  });

  test('timed out scores 0 and status timed_out', () => {
    const result = gradeAttempt({
      answerLine: 5,
      answerType: 'logical',
      chosenLine: 5,
      chosenType: 'logical',
      timedOut: true,
    });
    expect(result).toEqual({ status: 'timed_out', score: 0, lineCorrect: false, typeCorrect: false });
  });

  test('isNeedsViva returns true for wrong, skipped, timed_out and false for correct, voided', () => {
    expect(isNeedsViva('wrong')).toBe(true);
    expect(isNeedsViva('skipped')).toBe(true);
    expect(isNeedsViva('timed_out')).toBe(true);
    expect(isNeedsViva('correct')).toBe(false);
    expect(isNeedsViva('voided')).toBe(false);
  });

  test('grading constants match PRD (70 line + 30 type)', () => {
    expect(LINE_POINTS).toBe(70);
    expect(TYPE_POINTS).toBe(30);
  });
});
