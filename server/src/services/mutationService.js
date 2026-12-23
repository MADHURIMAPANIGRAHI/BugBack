const { parseJavaScript, extractFunctions } = require('./astExtractor');
const { BUG_TYPES, DEFAULT_ALLOWED_BUG_TYPES } = require('../constants/bugTypes');

const LOGICAL_SWAPS = { '&&': '||', '||': '&&' };
const BOUNDARY_SWAPS = { '<': '<=', '<=': '<', '>': '>=', '>=': '>' };
const FUNCTIONAL_OP_SWAPS = { '+': '-', '-': '+' };
const DATA_SWAPS = { '===': '==', '!==': '===', '==': '===', '!=': '!==' };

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

function extractFunctionSlice(source, startLine, endLine) {
  const lines = source.split(/\r?\n/);
  return lines.slice(startLine - 1, endLine).join('\n');
}

function applyCandidate(source, candidate, shouldReparse = true) {
  const mutatedSource =
    source.slice(0, candidate.start) + candidate.replacement + source.slice(candidate.end);

  if (shouldReparse) {
    parseJavaScript(mutatedSource);
  }

  const startLine = candidate.fnInfo.startLine;
  const endLine = candidate.fnInfo.endLine;

  return {
    mutatedSource,
    mutatedFunction: extractFunctionSlice(mutatedSource, startLine, endLine),
    answerLine: candidate.line,
    answerType: candidate.type,
    functionName: candidate.fnInfo.name,
    startLine,
    endLine,
  };
}

function collectFunctionalCandidates(source, fnInfo) {
  const candidates = [];

  fnInfo.path.traverse({
    BooleanLiteral(nodePath) {
      const { node } = nodePath;
      if (typeof node.start !== 'number' || typeof node.end !== 'number') return;
      const original = node.value ? 'true' : 'false';
      const replacement = node.value ? 'false' : 'true';
      candidates.push({
        type: 'functional',
        fnInfo,
        start: node.start,
        end: node.end,
        original,
        replacement,
        line: getLineNumberAt(source, node.start),
      });
    },
    BinaryExpression(nodePath) {
      const replacement = FUNCTIONAL_OP_SWAPS[nodePath.node.operator];
      if (!replacement) return;
      const range = findOperatorRange(source, nodePath.node);
      if (!range) return;
      candidates.push({
        type: 'functional',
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

function collectDataCandidates(source, fnInfo) {
  const candidates = [];

  fnInfo.path.traverse({
    BinaryExpression(nodePath) {
      const replacement = DATA_SWAPS[nodePath.node.operator];
      if (!replacement) return;
      const range = findOperatorRange(source, nodePath.node);
      if (!range) return;
      candidates.push({
        type: 'data',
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

function collectSyntaxCandidates(source, fnInfo) {
  const candidates = [];

  // Prefer removing a closing ')' from a call or if/for header inside the function
  fnInfo.path.traverse({
    CallExpression(nodePath) {
      const { node } = nodePath;
      if (typeof node.end !== 'number') return;
      const closeIndex = node.end - 1;
      if (source[closeIndex] !== ')') return;
      candidates.push({
        type: 'syntax',
        fnInfo,
        start: closeIndex,
        end: closeIndex + 1,
        original: ')',
        replacement: '',
        line: getLineNumberAt(source, closeIndex),
      });
    },
    IfStatement(nodePath) {
      const { test } = nodePath.node;
      if (!test || typeof test.end !== 'number') return;
      const slice = source.slice(test.end, Math.min(test.end + 10, source.length));
      const localIndex = slice.indexOf(')');
      if (localIndex === -1) return;
      const closeIndex = test.end + localIndex;
      candidates.push({
        type: 'syntax',
        fnInfo,
        start: closeIndex,
        end: closeIndex + 1,
        original: ')',
        replacement: '',
        line: getLineNumberAt(source, closeIndex),
      });
    },
  });

  // Fallback: closing '}' of the function body itself
  const bodyEnd = fnInfo.end - 1;
  if (candidates.length === 0 && source[bodyEnd] === '}') {
    candidates.push({
      type: 'syntax',
      fnInfo,
      start: bodyEnd,
      end: bodyEnd + 1,
      original: '}',
      replacement: '',
      line: getLineNumberAt(source, bodyEnd),
    });
  }

  return candidates;
}

function collectAssignmentInConditionCandidates(source, fnInfo) {
  const candidates = [];

  fnInfo.path.traverse({
    BinaryExpression(nodePath) {
      const { node, parent, parentKey } = nodePath;
      if (parentKey !== 'test') return;
      if (!parent || (parent.type !== 'IfStatement' && parent.type !== 'WhileStatement')) return;
      if (node.operator !== '===' && node.operator !== '==') return;
      // Only mutate when LHS is a plain variable so assignment stays valid JS
      if (node.left.type !== 'Identifier') return;

      const range = findOperatorRange(source, node);
      if (!range) return;
      candidates.push({
        type: 'assignment_in_condition',
        fnInfo,
        start: range.start,
        end: range.end,
        original: node.operator,
        replacement: '=',
        line: getLineNumberAt(source, range.start),
      });
    },
  });

  return candidates;
}

function collectLoopBugCandidates(source, fnInfo) {
  const candidates = [];

  fnInfo.path.traverse({
    ForStatement(nodePath) {
      const { init, update } = nodePath.node;

      if (update && update.type === 'UpdateExpression' && (update.operator === '++' || update.operator === '--')) {
        const text = source.slice(update.start, update.end);
        const localIdx = text.indexOf(update.operator);
        if (localIdx !== -1) {
          const start = update.start + localIdx;
          candidates.push({
            type: 'loop_bug',
            fnInfo,
            start,
            end: start + 2,
            original: update.operator,
            replacement: update.operator === '++' ? '--' : '++',
            line: getLineNumberAt(source, start),
          });
        }
      }

      if (update && update.type === 'AssignmentExpression' && (update.operator === '+=' || update.operator === '-=')) {
        const range = findOperatorRange(source, update);
        if (range) {
          candidates.push({
            type: 'loop_bug',
            fnInfo,
            start: range.start,
            end: range.end,
            original: update.operator,
            replacement: update.operator === '+=' ? '-=' : '+=',
            line: getLineNumberAt(source, range.start),
          });
        }
      }

      if (init && init.type === 'VariableDeclaration') {
        init.declarations.forEach((decl) => {
          if (decl.init && decl.init.type === 'NumericLiteral' && decl.init.value === 0) {
            candidates.push({
              type: 'loop_bug',
              fnInfo,
              start: decl.init.start,
              end: decl.init.end,
              original: '0',
              replacement: '1',
              line: getLineNumberAt(source, decl.init.start),
            });
          }
        });
      }
    },
  });

  return candidates;
}

function collectReturnBugCandidates(source, fnInfo) {
  const candidates = [];

  fnInfo.path.traverse({
    ReturnStatement(nodePath) {
      const { node } = nodePath;
      if (!node.argument) return;
      // Only mutate single-line returns so line numbers never shift
      if (node.loc.start.line !== node.argument.loc.end.line) return;

      const start = node.start + 'return'.length;
      const end = node.argument.end;
      candidates.push({
        type: 'return_bug',
        fnInfo,
        start,
        end,
        original: source.slice(node.start, end),
        replacement: '',
        line: getLineNumberAt(source, node.start),
      });
    },
  });

  return candidates;
}

function collectArrayIndexCandidates(source, fnInfo) {
  const candidates = [];

  fnInfo.path.traverse({
    BinaryExpression(nodePath) {
      const { node } = nodePath;
      if (node.operator !== '-') return;
      if (node.right.type !== 'NumericLiteral' || node.right.value !== 1) return;
      if (
        node.left.type === 'MemberExpression' &&
        !node.left.computed &&
        node.left.property.type === 'Identifier' &&
        node.left.property.name === 'length'
      ) {
        candidates.push({
          type: 'array_index',
          fnInfo,
          start: node.left.end,
          end: node.right.end,
          original: source.slice(node.start, node.end),
          replacement: '',
          line: getLineNumberAt(source, node.left.end),
        });
      }
    },
    MemberExpression(nodePath) {
      const { node } = nodePath;
      if (!node.computed) return;
      if (node.property.type !== 'NumericLiteral') return;
      if (node.property.value !== 0 && node.property.value !== 1) return;

      const replacement = node.property.value === 0 ? '1' : '0';
      candidates.push({
        type: 'array_index',
        fnInfo,
        start: node.property.start,
        end: node.property.end,
        original: String(node.property.value),
        replacement,
        line: getLineNumberAt(source, node.property.start),
      });
    },
  });

  return candidates;
}

function collectAsyncAwaitCandidates(source, fnInfo) {
  if (!fnInfo.async) return [];
  const candidates = [];

  fnInfo.path.traverse({
    AwaitExpression(nodePath) {
      // Stay inside the target async function, don't cross into nested functions
      if (nodePath.getFunctionParent() !== fnInfo.path) return;
      const { node } = nodePath;
      if (!node.argument) return;
      if (node.loc.start.line !== node.argument.loc.start.line) return;

      candidates.push({
        type: 'async_await',
        fnInfo,
        start: node.start,
        end: node.argument.start,
        original: source.slice(node.start, node.argument.start),
        replacement: '',
        line: getLineNumberAt(source, node.start),
      });
    },
  });

  return candidates;
}

function collectCandidatesForType(source, fnInfo, bugType) {
  if (bugType === 'logical' || bugType === 'unit_boundary') {
    return collectLogicalAndBoundaryCandidates(source, fnInfo).filter((c) => c.type === bugType);
  }
  if (bugType === 'functional') return collectFunctionalCandidates(source, fnInfo);
  if (bugType === 'data') return collectDataCandidates(source, fnInfo);
  if (bugType === 'syntax') return collectSyntaxCandidates(source, fnInfo);
  if (bugType === 'assignment_in_condition') return collectAssignmentInConditionCandidates(source, fnInfo);
  if (bugType === 'loop_bug') return collectLoopBugCandidates(source, fnInfo);
  if (bugType === 'return_bug') return collectReturnBugCandidates(source, fnInfo);
  if (bugType === 'array_index') return collectArrayIndexCandidates(source, fnInfo);
  if (bugType === 'async_await') return collectAsyncAwaitCandidates(source, fnInfo);
  return [];
}

function shuffle(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function createMutation(source, { preferredType = null, allowedTypes = DEFAULT_ALLOWED_BUG_TYPES, allowFallback = true } = {}) {
  const { functions } = extractFunctions(source);
  if (functions.length === 0) {
    return { ok: false, errorCode: 'NO_ELIGIBLE_FUNCTION', message: 'No eligible function found in uploaded file' };
  }

  // Shuffle allowedTypes so every eligible category gets picked randomly instead of always favoring the first item ('syntax')
  const shuffledAllowed = shuffle(allowedTypes);
  const primaryList = preferredType ? [preferredType] : shuffledAllowed;
  const searchOrder = allowFallback
    ? [...new Set([...primaryList, ...shuffledAllowed])]
    : [...new Set(primaryList)];

  for (let i = 0; i < searchOrder.length; i += 1) {
    const type = searchOrder[i];
    const matches = functions.flatMap((fn) => collectCandidatesForType(source, fn, type));
    if (matches.length === 0) continue;

    // Pick one deterministic-safe candidate (random among eligible matches)
    const picked = matches[Math.floor(Math.random() * matches.length)];
    const shouldReparse = BUG_TYPES[type] ? BUG_TYPES[type].reparse : true;
    const result = applyCandidate(source, picked, shouldReparse);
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
  extractFunctionSlice,
  applyCandidate,
  createMutation,
};
