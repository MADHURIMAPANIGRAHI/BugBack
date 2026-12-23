const { parseJavaScript, extractFunctions } = require('./astExtractor');

const LOGICAL_SWAPS = { '&&': '||', '||': '&&' };
const BOUNDARY_SWAPS = { '<': '<=', '<=': '<', '>': '>=', '>=': '>' };

// Finds the exact operator index between left.end and right.start so strings/comments are ignored
function findOperatorRange(source, node) {
  const gapStart = node.left.end;
  const gapEnd = node.right.start;
  const between = source.slice(gapStart, gapEnd);
  const localIndex = between.indexOf(node.operator);
  if (localIndex === -1) return null;

  const start = gapStart + localIndex;
  const end = start + node.operator.length;
  return {
    start,
    end,
    line: node.loc.start.line,
  };
}

function getLineNumberAt(source, index) {
  let line = 1;
  for (let i = 0; i < index; i += 1) {
    if (source.charCodeAt(i) === 10) line += 1;
  }
  return line;
}

function collectLogicalAndBoundaryCandidates(source, fnInfo) {
  const candidates = [];

  fnInfo.path.traverse({
    LogicalExpression(nodePath) {
      const replacement = LOGICAL_SWAPS[nodePath.node.operator];
      if (!replacement) return;
      const range = findOperatorRange(source, nodePath.node);
      if (!range) return;

      candidates.push({
        type: 'logical',
        fnInfo,
        start: range.start,
        end: range.end,
        original: nodePath.node.operator,
        replacement,
        line: getLineNumberAt(source, range.start),
      });
    },
    BinaryExpression(nodePath) {
      const replacement = BOUNDARY_SWAPS[nodePath.node.operator];
      if (!replacement) return;
      const range = findOperatorRange(source, nodePath.node);
      if (!range) return;

      candidates.push({
        type: 'unit_boundary',
        fnInfo,
        start: range.start,
        end: range.end,
        original: nodePath.node.operator,
        replacement,
        line: getLineNumberAt(source, range.start),
      });
    },
  });

  return candidates;
}

function applyCandidate(source, candidate, shouldReparse = true) {
  const mutatedSource =
    source.slice(0, candidate.start) + candidate.replacement + source.slice(candidate.end);

  if (shouldReparse) {
    parseJavaScript(mutatedSource);
  }

  return {
    mutatedSource,
    answerLine: candidate.line,
    answerType: candidate.type,
    functionName: candidate.fnInfo.name,
    startLine: candidate.fnInfo.startLine,
    endLine: candidate.fnInfo.endLine,
  };
}

function collectCandidatesForType(source, fnInfo, bugType) {
  if (bugType === 'logical' || bugType === 'unit_boundary') {
    return collectLogicalAndBoundaryCandidates(source, fnInfo).filter((c) => c.type === bugType);
  }
  return [];
}

function createMutation(source, { preferredType = null, allowedTypes = ['logical', 'unit_boundary'], allowFallback = true } = {}) {
  const { functions } = extractFunctions(source);
  if (functions.length === 0) {
    return { ok: false, errorCode: 'NO_ELIGIBLE_FUNCTION', message: 'No eligible function found in uploaded file' };
  }

  const primaryList = preferredType ? [preferredType] : allowedTypes;
  const searchOrder = allowFallback
    ? [...new Set([...primaryList, ...allowedTypes])]
    : [...new Set(primaryList)];

  for (let i = 0; i < searchOrder.length; i += 1) {
    const type = searchOrder[i];
    const matches = functions.flatMap((fn) => collectCandidatesForType(source, fn, type));
    if (matches.length === 0) continue;

    // Pick one deterministic-safe candidate (random among eligible matches)
    const picked = matches[Math.floor(Math.random() * matches.length)];
    const result = applyCandidate(source, picked, true);
    return {
      ok: true,
      ...result,
      requestedType: preferredType || null,
      usedFallback: Boolean(preferredType && type !== preferredType),
    };
  }

  return {
    ok: false,
    errorCode: 'NO_ELIGIBLE_MUTATION',
    message: 'No matching bug location found for the selected bug type(s)',
  };
}

module.exports = {
  findOperatorRange,
  getLineNumberAt,
  applyCandidate,
  createMutation,
};
