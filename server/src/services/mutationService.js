const { parseJavaScript, extractFunctions } = require('./astExtractor');
const { BUG_TYPES, DEFAULT_ALLOWED_BUG_TYPES } = require('../constants/bugTypes');

const LOGICAL_SWAPS = { '&&': '||', '||': '&&', '??': '||' };
const BOUNDARY_SWAPS = { '<': '<=', '<=': '<', '>': '>=', '>=': '>' };
const FUNCTIONAL_OP_SWAPS = { '+': '-', '-': '+', '*': '/', '/': '*' };
const FUNCTIONAL_ASSIGN_SWAPS = { '+=': '-=', '-=': '+=' };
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
    UnaryExpression(nodePath) {
      const { node } = nodePath;
      if (node.operator !== '!' || !node.prefix) return;
      if (typeof node.start !== 'number' || !node.argument || typeof node.argument.start !== 'number') return;
      if (source[node.start] !== '!') return;
      // Avoid touching double-bang '!!x'
      if (source[node.start + 1] === '!') return;

      candidates.push({
        type: 'logical',
        fnInfo,
        start: node.start,
        end: node.start + 1,
        original: '!',
        replacement: '',
        line: getLineNumberAt(source, node.start),
      });
    },
    BreakStatement(nodePath) {
      const { node } = nodePath;
      if (node.label || typeof node.start !== 'number') return;
      if (source.slice(node.start, node.start + 5) !== 'break') return;
      candidates.push({
        type: 'logical',
        fnInfo,
        start: node.start,
        end: node.start + 5,
        original: 'break',
        replacement: 'continue',
        line: getLineNumberAt(source, node.start),
      });
    },
    ContinueStatement(nodePath) {
      const { node } = nodePath;
      if (node.label || typeof node.start !== 'number') return;
      if (source.slice(node.start, node.start + 8) !== 'continue') return;
      candidates.push({
        type: 'logical',
        fnInfo,
        start: node.start,
        end: node.start + 8,
        original: 'continue',
        replacement: 'break',
        line: getLineNumberAt(source, node.start),
      });
    },
    CallExpression(nodePath) {
      const { node } = nodePath;
      if (node.callee && node.callee.type === 'MemberExpression' && !node.callee.computed) {
        const method = node.callee.property && node.callee.property.name;
        // .trim() -> drop call (whitespace-only boundary bug)
        if (method === 'trim' && node.arguments.length === 0) {
          candidates.push({
            type: 'unit_boundary',
            fnInfo,
            start: node.callee.object.end,
            end: node.end,
            original: source.slice(node.callee.object.end, node.end),
            replacement: '',
            line: getLineNumberAt(source, node.callee.property.start),
          });
        }
        // Math.trunc(x) -> Math.floor(x) (negative rounding boundary bug)
        if (
          node.callee.object &&
          node.callee.object.name === 'Math' &&
          method === 'trunc'
        ) {
          candidates.push({
            type: 'unit_boundary',
            fnInfo,
            start: node.callee.property.start,
            end: node.callee.property.end,
            original: 'trunc',
            replacement: 'floor',
            line: getLineNumberAt(source, node.callee.property.start),
          });
        }
      }
    },
    BinaryExpression(nodePath) {
      const { node } = nodePath;
      // Boolean indexOf trap: arr.indexOf(x) !== -1 -> arr.indexOf(x)
      if (
        (node.operator === '!==' || node.operator === '!=' || node.operator === '>=') &&
        node.left &&
        node.left.type === 'CallExpression' &&
        node.left.callee &&
        node.left.callee.type === 'MemberExpression' &&
        !node.left.callee.computed &&
        node.left.callee.property &&
        node.left.callee.property.name === 'indexOf' &&
        ((node.right.type === 'UnaryExpression' &&
          node.right.operator === '-' &&
          node.right.argument &&
          node.right.argument.value === 1) ||
          (node.right.type === 'NumericLiteral' && node.right.value === 0))
      ) {
        candidates.push({
          type: 'logical',
          fnInfo,
          start: node.left.end,
          end: node.end,
          original: source.slice(node.left.end, node.end),
          replacement: '',
          line: getLineNumberAt(source, node.left.end),
        });
      }

      // Empty/single-item collection boundary: x.length === 0 -> x.length === 1 (or > 0 -> > 1)
      if (
        (node.operator === '===' || node.operator === '==' || node.operator === '>') &&
        node.left &&
        node.left.type === 'MemberExpression' &&
        !node.left.computed &&
        node.left.property &&
        node.left.property.name === 'length' &&
        node.right &&
        node.right.type === 'NumericLiteral' &&
        node.right.value === 0
      ) {
        candidates.push({
          type: 'unit_boundary',
          fnInfo,
          start: node.right.start,
          end: node.right.end,
          original: '0',
          replacement: '1',
          line: getLineNumberAt(source, node.right.start),
        });
      }

      const replacement = BOUNDARY_SWAPS[node.operator];
      if (!replacement) return;
      const range = findOperatorRange(source, node);
      if (!range) return;

      candidates.push({
        type: 'unit_boundary',
        fnInfo,
        start: range.start,
        end: range.end,
        original: node.operator,
        replacement,
        line: getLineNumberAt(source, range.start),
      });
    },
    OptionalMemberExpression(nodePath) {
      const { node } = nodePath;
      // Null/undefined edge case: obj?.prop -> obj.prop
      if (!node.optional || !node.object || !node.property) return;
      const between = source.slice(node.object.end, node.property.start);
      const qIdx = between.indexOf('?.');
      if (qIdx === -1) return;
      const start = node.object.end + qIdx;
      candidates.push({
        type: 'unit_boundary',
        fnInfo,
        start,
        end: start + 2,
        original: '?.',
        replacement: '.',
        line: getLineNumberAt(source, start),
      });
    },
    ArrowFunctionExpression(nodePath) {
      const { node } = nodePath;
      // Arrow object return label trap: () => ({ a: 1 }) -> () => { a: 1 }
      if (node.body && node.body.type === 'ObjectExpression') {
        const before = source.slice(Math.max(0, node.body.start - 3), node.body.start);
        const after = source.slice(node.body.end, Math.min(source.length, node.body.end + 3));
        const openParen = before.lastIndexOf('(');
        const closeParen = after.indexOf(')');
        if (openParen !== -1 && closeParen !== -1) {
          candidates.push({
            type: 'logical',
            fnInfo,
            start: Math.max(0, node.body.start - 3) + openParen,
            end: node.body.end + closeParen + 1,
            original: source.slice(Math.max(0, node.body.start - 3) + openParen, node.body.end + closeParen + 1),
            replacement: source.slice(node.body.start, node.body.end),
            line: getLineNumberAt(source, node.body.start),
          });
        }
      }
    },
    IfStatement(nodePath) {
      const { test } = nodePath.node;
      if (!test || typeof test.start !== 'number' || typeof test.end !== 'number') return;
      // Avoid double-negating an existing `!x` (handled by UnaryExpression)
      if (test.type === 'UnaryExpression' && test.operator === '!') return;
      const original = source.slice(test.start, test.end);
      const needsParens = !['Identifier', 'MemberExpression', 'CallExpression'].includes(test.type);
      const replacement = needsParens ? `!(${original})` : `!${original}`;
      candidates.push({
        type: 'logical',
        fnInfo,
        start: test.start,
        end: test.end,
        original,
        replacement,
        line: getLineNumberAt(source, test.start),
      });
    },
    ConditionalExpression(nodePath) {
      const { consequent, alternate } = nodePath.node;
      if (
        !consequent ||
        !alternate ||
        typeof consequent.start !== 'number' ||
        typeof alternate.end !== 'number'
      ) {
        return;
      }
      if (consequent.loc.start.line !== alternate.loc.end.line) return;
      const consText = source.slice(consequent.start, consequent.end);
      const altText = source.slice(alternate.start, alternate.end);
      if (consText === altText) return;
      const between = source.slice(consequent.end, alternate.start);
      candidates.push({
        type: 'logical',
        fnInfo,
        start: consequent.start,
        end: alternate.end,
        original: source.slice(consequent.start, alternate.end),
        replacement: `${altText}${between}${consText}`,
        line: getLineNumberAt(source, consequent.start),
      });
    },
  });

  // Reverse comparison direction inside if/while conditions as a logical bug
  const REVERSE_COMPARISON = { '<': '>=', '<=': '>', '>': '<=', '>=': '<' };
  fnInfo.path.traverse({
    BinaryExpression(nodePath) {
      const { node, parent } = nodePath;
      // Incorrect operator precedence: (a + b) / 2 -> a + b / 2
      if (
        node.extra &&
        node.extra.parenthesized &&
        (node.operator === '+' || node.operator === '-') &&
        parent &&
        parent.type === 'BinaryExpression' &&
        (parent.operator === '*' || parent.operator === '/' || parent.operator === '%')
      ) {
        const parenStart = node.extra.parenStart;
        const afterParen = source.indexOf(')', node.end);
        if (typeof parenStart === 'number' && parenStart >= 0 && afterParen !== -1) {
          candidates.push({
            type: 'logical',
            fnInfo,
            start: parenStart,
            end: afterParen + 1,
            original: source.slice(parenStart, afterParen + 1),
            replacement: source.slice(node.start, node.end),
            line: getLineNumberAt(source, parenStart),
          });
        }
      }

      const replacement = REVERSE_COMPARISON[node.operator];
      if (!replacement) return;
      const inCondition =
        parent &&
        ((parent.type === 'IfStatement' && parent.test === node) ||
          (parent.type === 'WhileStatement' && parent.test === node));
      if (!inCondition) return;
      const range = findOperatorRange(source, node);
      if (!range) return;
      candidates.push({
        type: 'logical',
        fnInfo,
        start: range.start,
        end: range.end,
        original: node.operator,
        replacement,
        line: getLineNumberAt(source, range.start),
      });
    },
    LogicalExpression(nodePath) {
      const { node, parent } = nodePath;
      // Incorrect operator precedence: (a || b) && c -> a || b && c
      if (
        node.extra &&
        node.extra.parenthesized &&
        node.operator === '||' &&
        parent &&
        parent.type === 'LogicalExpression' &&
        parent.operator === '&&'
      ) {
        const parenStart = node.extra.parenStart;
        const afterParen = source.indexOf(')', node.end);
        if (typeof parenStart === 'number' && parenStart >= 0 && afterParen !== -1) {
          candidates.push({
            type: 'logical',
            fnInfo,
            start: parenStart,
            end: afterParen + 1,
            original: source.slice(parenStart, afterParen + 1),
            replacement: source.slice(node.start, node.end),
            line: getLineNumberAt(source, parenStart),
          });
        }
      }
    },
    SwitchStatement(nodePath) {
      // Switch statement fall-through: drop break; from a non-last case
      const cases = nodePath.node.cases || [];
      for (let i = 0; i < cases.length - 1; i += 1) {
        const consequent = cases[i].consequent || [];
        const lastStmt = consequent[consequent.length - 1];
        if (
          lastStmt &&
          lastStmt.type === 'BreakStatement' &&
          !lastStmt.label &&
          typeof lastStmt.start === 'number'
        ) {
          candidates.push({
            type: 'logical',
            fnInfo,
            start: lastStmt.start,
            end: lastStmt.end,
            original: source.slice(lastStmt.start, lastStmt.end),
            replacement: '',
            line: getLineNumberAt(source, lastStmt.start),
          });
        }
      }
    },
    BlockStatement(nodePath) {
      // Unreachable / dead code: swap return with the preceding expression statement
      const body = nodePath.node.body || [];
      if (body.length < 2) return;
      const prev = body[body.length - 2];
      const last = body[body.length - 1];
      if (
        prev.type === 'ExpressionStatement' &&
        last.type === 'ReturnStatement' &&
        prev.loc.start.line === prev.loc.end.line &&
        last.loc.start.line === last.loc.end.line
      ) {
        const between = source.slice(prev.end, last.start);
        const prevText = source.slice(prev.start, prev.end);
        const lastText = source.slice(last.start, last.end);
        candidates.push({
          type: 'logical',
          fnInfo,
          start: prev.start,
          end: last.end,
          original: source.slice(prev.start, last.end),
          replacement: `${lastText}${between}${prevText}`,
          line: getLineNumberAt(source, prev.start),
        });
      }
    },
    AssignmentExpression(nodePath) {
      // Shadowed variable bug: x = val -> let x = val in inner block
      const { node, parent } = nodePath;
      if (node.operator !== '=' || !parent || parent.type !== 'ExpressionStatement') return;
      if (!node.left || node.left.type !== 'Identifier') return;
      const blockParent = nodePath.findParent((p) => p.isBlockStatement());
      if (!blockParent || blockParent === fnInfo.path.get('body')) return;
      const binding = blockParent.scope.getBinding(node.left.name);
      if (!binding || (binding.kind !== 'let' && binding.kind !== 'var')) return;
      if (binding.scope === blockParent.scope) return;
      candidates.push({
        type: 'logical',
        fnInfo,
        start: node.left.start,
        end: node.left.end,
        original: node.left.name,
        replacement: `let ${node.left.name}`,
        line: getLineNumberAt(source, node.left.start),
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
    AssignmentExpression(nodePath) {
      const replacement = FUNCTIONAL_ASSIGN_SWAPS[nodePath.node.operator];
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
    NullLiteral(nodePath) {
      const { node } = nodePath;
      if (typeof node.start !== 'number' || typeof node.end !== 'number') return;
      candidates.push({
        type: 'functional',
        fnInfo,
        start: node.start,
        end: node.end,
        original: 'null',
        replacement: 'undefined',
        line: getLineNumberAt(source, node.start),
      });
    },
    UpdateExpression(nodePath) {
      const { node, parent } = nodePath;
      if (parent && parent.type === 'ForStatement') return;
      if (node.operator !== '++' && node.operator !== '--') return;
      const text = source.slice(node.start, node.end);
      const localIdx = text.indexOf(node.operator);
      if (localIdx === -1) return;
      const start = node.start + localIdx;
      candidates.push({
        type: 'functional',
        fnInfo,
        start,
        end: start + 2,
        original: node.operator,
        replacement: node.operator === '++' ? '--' : '++',
        line: getLineNumberAt(source, start),
      });
    },
    JSXAttribute(nodePath) {
      const { node } = nodePath;
      // Boolean prop as string: disabled={false} -> disabled="false"
      if (
        node.value &&
        node.value.type === 'JSXExpressionContainer' &&
        node.value.expression &&
        node.value.expression.type === 'BooleanLiteral'
      ) {
        const val = node.value.expression.value ? 'true' : 'false';
        candidates.push({
          type: 'functional',
          fnInfo,
          start: node.value.start,
          end: node.value.end,
          original: source.slice(node.value.start, node.value.end),
          replacement: `"${val}"`,
          line: getLineNumberAt(source, node.value.start),
        });
      }

      // Missing key prop inside JSX .map()
      if (
        node.name &&
        node.name.type === 'JSXIdentifier' &&
        node.name.name === 'key' &&
        nodePath.findParent(
          (p) =>
            p.isCallExpression() &&
            p.node.callee &&
            p.node.callee.property &&
            p.node.callee.property.name === 'map'
        )
      ) {
        candidates.push({
          type: 'functional',
          fnInfo,
          start: node.start,
          end: node.end,
          original: source.slice(node.start, node.end),
          replacement: '',
          line: getLineNumberAt(source, node.start),
        });
      }

      // SVG attribute casing: strokeWidth -> stroke-width, fillRule -> fill-rule, viewBox -> viewbox
      const SVG_CASING = {
        strokeWidth: 'stroke-width',
        fillRule: 'fill-rule',
        viewBox: 'viewbox',
      };
      if (
        node.name &&
        node.name.type === 'JSXIdentifier' &&
        SVG_CASING[node.name.name]
      ) {
        candidates.push({
          type: 'functional',
          fnInfo,
          start: node.name.start,
          end: node.name.end,
          original: node.name.name,
          replacement: SVG_CASING[node.name.name],
          line: getLineNumberAt(source, node.name.start),
        });
      }
    },
    ExpressionStatement(nodePath) {
      const expr = nodePath.node.expression;
      // Remove e.preventDefault();
      if (
        expr &&
        expr.type === 'CallExpression' &&
        expr.callee &&
        expr.callee.type === 'MemberExpression' &&
        !expr.callee.computed &&
        expr.callee.property &&
        expr.callee.property.name === 'preventDefault' &&
        expr.arguments.length === 0
      ) {
        candidates.push({
          type: 'functional',
          fnInfo,
          start: nodePath.node.start,
          end: nodePath.node.end,
          original: source.slice(nodePath.node.start, nodePath.node.end),
          replacement: '',
          line: getLineNumberAt(source, nodePath.node.start),
        });
      }
    },
    MemberExpression(nodePath) {
      const { node } = nodePath;
      if (node.computed || !node.property) return;
      // event.currentTarget -> event.target
      if (node.property.name === 'currentTarget') {
        candidates.push({
          type: 'functional',
          fnInfo,
          start: node.property.start,
          end: node.property.end,
          original: 'currentTarget',
          replacement: 'target',
          line: getLineNumberAt(source, node.property.start),
        });
      }
      // .replaceAll( -> .replace(
      if (node.property.name === 'replaceAll') {
        candidates.push({
          type: 'functional',
          fnInfo,
          start: node.property.start,
          end: node.property.end,
          original: 'replaceAll',
          replacement: 'replace',
          line: getLineNumberAt(source, node.property.start),
        });
      }
      // Timezone/UTC mismatch: getUTCDate -> getDate
      if (node.property.name === 'getUTCDate') {
        candidates.push({
          type: 'functional',
          fnInfo,
          start: node.property.start,
          end: node.property.end,
          original: 'getUTCDate',
          replacement: 'getDate',
          line: getLineNumberAt(source, node.property.start),
        });
      }
    },
    CallExpression(nodePath) {
      const { node } = nodePath;
      if (node.callee && node.callee.type === 'MemberExpression' && !node.callee.computed) {
        const method = node.callee.property && node.callee.property.name;
        // Case-sensitive search bug: drop .toLowerCase() / .toUpperCase()
        if ((method === 'toLowerCase' || method === 'toUpperCase') && node.arguments.length === 0) {
          candidates.push({
            type: 'functional',
            fnInfo,
            start: node.callee.object.end,
            end: node.end,
            original: source.slice(node.callee.object.end, node.end),
            replacement: '',
            line: getLineNumberAt(source, node.callee.property.start),
          });
        }
        // Timezone/UTC mismatch: .toISOString() -> .toLocaleString()
        if (method === 'toISOString' && node.arguments.length === 0) {
          candidates.push({
            type: 'functional',
            fnInfo,
            start: node.callee.property.start,
            end: node.callee.property.end,
            original: 'toISOString',
            replacement: 'toLocaleString',
            line: getLineNumberAt(source, node.callee.property.start),
          });
        }
      }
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
    LogicalExpression(nodePath) {
      // Implicit falsy coercion: val ?? defaultVal -> val || defaultVal
      if (nodePath.node.operator !== '??') return;
      const range = findOperatorRange(source, nodePath.node);
      if (!range) return;
      candidates.push({
        type: 'data',
        fnInfo,
        start: range.start,
        end: range.end,
        original: '??',
        replacement: '||',
        line: getLineNumberAt(source, range.start),
      });
    },
    CallExpression(nodePath) {
      const { node } = nodePath;
      // NaN comparison bug: Number.isNaN(x) -> x === NaN
      if (
        node.callee &&
        node.callee.type === 'MemberExpression' &&
        !node.callee.computed &&
        node.callee.object &&
        node.callee.object.name === 'Number' &&
        node.callee.property &&
        node.callee.property.name === 'isNaN' &&
        node.arguments.length === 1
      ) {
        const argText = source.slice(node.arguments[0].start, node.arguments[0].end);
        candidates.push({
          type: 'data',
          fnInfo,
          start: node.start,
          end: node.end,
          original: source.slice(node.start, node.end),
          replacement: `${argText} === NaN`,
          line: getLineNumberAt(source, node.start),
        });
      }
      // String coercion trap: Number(x) -> x
      if (
        node.callee &&
        node.callee.type === 'Identifier' &&
        node.callee.name === 'Number' &&
        node.arguments.length === 1
      ) {
        const argText = source.slice(node.arguments[0].start, node.arguments[0].end);
        candidates.push({
          type: 'data',
          fnInfo,
          start: node.start,
          end: node.end,
          original: source.slice(node.start, node.end),
          replacement: argText,
          line: getLineNumberAt(source, node.start),
        });
      }
      // Date equality by reference trap: date.getTime() -> date
      if (
        node.callee &&
        node.callee.type === 'MemberExpression' &&
        !node.callee.computed &&
        node.callee.property &&
        node.callee.property.name === 'getTime' &&
        node.arguments.length === 0
      ) {
        candidates.push({
          type: 'data',
          fnInfo,
          start: node.callee.object.end,
          end: node.end,
          original: source.slice(node.callee.object.end, node.end),
          replacement: '',
          line: getLineNumberAt(source, node.callee.property.start),
        });
      }
    },
  });

  return candidates;
}

function collectSyntaxCandidates(source, fnInfo) {
  const candidates = [];

  // Prefer removing a closing ')' from a call or if/for header inside the function
  fnInfo.path.traverse({
    TryStatement(nodePath) {
      const { handler, finalizer } = nodePath.node;
      // Missing catch or finally clause
      if (handler && !finalizer) {
        candidates.push({
          type: 'syntax',
          fnInfo,
          start: handler.start,
          end: handler.end,
          original: source.slice(handler.start, handler.end),
          replacement: '',
          line: getLineNumberAt(source, handler.start),
        });
      }
    },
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
    WhileStatement(nodePath) {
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
    ForStatement(nodePath) {
      const { update, test } = nodePath.node;
      const anchor = update || test;
      if (!anchor || typeof anchor.end !== 'number') return;
      const slice = source.slice(anchor.end, Math.min(anchor.end + 10, source.length));
      const localIndex = slice.indexOf(')');
      if (localIndex === -1) return;
      const closeIndex = anchor.end + localIndex;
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
    StringLiteral(nodePath) {
      const { node } = nodePath;
      if (typeof node.start !== 'number' || typeof node.end !== 'number') return;
      if (node.loc && node.loc.start.line !== node.loc.end.line) return;
      const quote = source[node.end - 1];
      if (quote !== '"' && quote !== "'") return;
      // Unterminated string literal: remove closing quote
      candidates.push({
        type: 'syntax',
        fnInfo,
        start: node.end - 1,
        end: node.end,
        original: quote,
        replacement: '',
        line: getLineNumberAt(source, node.end - 1),
      });
    },
    VariableDeclarator(nodePath) {
      const { node, parent } = nodePath;
      if (!parent || parent.kind !== 'const' || !node.init) return;
      if (typeof node.id.end !== 'number' || typeof node.init.end !== 'number') return;
      // Missing initializer in const declaration: `const x = value` -> `const x`
      candidates.push({
        type: 'syntax',
        fnInfo,
        start: node.id.end,
        end: node.init.end,
        original: source.slice(node.id.end, node.init.end),
        replacement: '',
        line: getLineNumberAt(source, node.id.end),
      });
    },
  });

  // Duplicate parameter name (e.g. function greet(name) -> function greet(name, name))
  if (
    fnInfo.path.node &&
    Array.isArray(fnInfo.path.node.params) &&
    fnInfo.path.node.params.length >= 1
  ) {
    const firstParam = fnInfo.path.node.params[0];
    if (firstParam.type === 'Identifier' && typeof firstParam.end === 'number') {
      candidates.push({
        type: 'syntax',
        fnInfo,
        start: firstParam.end,
        end: firstParam.end,
        original: firstParam.name,
        replacement: `, ${firstParam.name}`,
        line: getLineNumberAt(source, firstParam.end),
      });
    }
  }

  // Fallback: closing '}' of the function body (Unexpected end of input)
  const bodyEnd = fnInfo.end - 1;
  if (source[bodyEnd] === '}') {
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
      const isCondition =
        (parentKey === 'test' &&
          parent &&
          (parent.type === 'IfStatement' ||
            parent.type === 'WhileStatement' ||
            parent.type === 'DoWhileStatement' ||
            parent.type === 'ForStatement' ||
            parent.type === 'ConditionalExpression')) ||
        (parent &&
          (parent.type === 'ArrowFunctionExpression' || parent.type === 'ReturnStatement') &&
          nodePath.findParent(
            (p) =>
              p.isCallExpression() &&
              p.node.callee &&
              p.node.callee.property &&
              (p.node.callee.property.name === 'find' ||
                p.node.callee.property.name === 'filter')
          ));
      if (!isCondition) return;
      if (node.operator !== '===' && node.operator !== '==') return;
      // Only mutate when LHS is a valid assignment target so output remains valid JS
      if (node.left.type !== 'Identifier' && node.left.type !== 'MemberExpression') return;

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
          // Reverse loop off-by-one: arr.length - 1 -> arr.length
          if (
            decl.init &&
            decl.init.type === 'BinaryExpression' &&
            decl.init.operator === '-' &&
            decl.init.right.type === 'NumericLiteral' &&
            decl.init.right.value === 1 &&
            decl.init.left.type === 'MemberExpression' &&
            decl.init.left.property &&
            decl.init.left.property.name === 'length'
          ) {
            candidates.push({
              type: 'loop_bug',
              fnInfo,
              start: decl.init.left.end,
              end: decl.init.right.end,
              original: source.slice(decl.init.left.end, decl.init.right.end),
              replacement: '',
              line: getLineNumberAt(source, decl.init.left.end),
            });
          }
        });
      }

      if (nodePath.node.test && nodePath.node.test.type === 'BinaryExpression') {
        const testSwap = BOUNDARY_SWAPS[nodePath.node.test.operator];
        if (testSwap) {
          const range = findOperatorRange(source, nodePath.node.test);
          if (range) {
            candidates.push({
              type: 'loop_bug',
              fnInfo,
              start: range.start,
              end: range.end,
              original: nodePath.node.test.operator,
              replacement: testSwap,
              line: getLineNumberAt(source, range.start),
            });
          }
        }
      }
    },
    WhileStatement(nodePath) {
      nodePath.traverse({
        UpdateExpression(upPath) {
          const { node } = upPath;
          if (node.operator !== '++' && node.operator !== '--') return;
          const text = source.slice(node.start, node.end);
          const localIdx = text.indexOf(node.operator);
          if (localIdx === -1) return;
          const start = node.start + localIdx;
          candidates.push({
            type: 'loop_bug',
            fnInfo,
            start,
            end: start + 2,
            original: node.operator,
            replacement: node.operator === '++' ? '--' : '++',
            line: getLineNumberAt(source, start),
          });
        },
        AssignmentExpression(asPath) {
          const replacement = FUNCTIONAL_ASSIGN_SWAPS[asPath.node.operator];
          if (!replacement) return;
          const range = findOperatorRange(source, asPath.node);
          if (!range) return;
          candidates.push({
            type: 'loop_bug',
            fnInfo,
            start: range.start,
            end: range.end,
            original: asPath.node.operator,
            replacement,
            line: getLineNumberAt(source, range.start),
          });
        },
      });
    },
    ForOfStatement(nodePath) {
      const { left, right } = nodePath.node;
      // for...in vs for...of mix-up: for (const x of arr) -> for (const x in arr)
      if (!left || !right || typeof left.end !== 'number' || typeof right.start !== 'number') return;
      const between = source.slice(left.end, right.start);
      const match = /\bof\b/.exec(between);
      if (!match) return;
      const start = left.end + match.index;
      candidates.push({
        type: 'loop_bug',
        fnInfo,
        start,
        end: start + 2,
        original: 'of',
        replacement: 'in',
        line: getLineNumberAt(source, start),
      });
    },
    CallExpression(nodePath) {
      const { node } = nodePath;
      // .reduce(fn, init) -> .reduce(fn) (missing initial value trap)
      if (
        node.callee &&
        node.callee.type === 'MemberExpression' &&
        !node.callee.computed &&
        node.callee.property &&
        node.callee.property.name === 'reduce' &&
        node.arguments.length === 2
      ) {
        candidates.push({
          type: 'loop_bug',
          fnInfo,
          start: node.arguments[0].end,
          end: node.arguments[1].end,
          original: source.slice(node.arguments[0].end, node.arguments[1].end),
          replacement: '',
          line: getLineNumberAt(source, node.arguments[1].start),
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
      const { node, parent } = nodePath;
      if (node.computed && node.property.type === 'NumericLiteral') {
        const val = node.property.value;
        const replacement = val === 0 ? '1' : val === 1 ? '0' : String(val + 1);
        candidates.push({
          type: 'array_index',
          fnInfo,
          start: node.property.start,
          end: node.property.end,
          original: String(val),
          replacement,
          line: getLineNumberAt(source, node.property.start),
        });
        return;
      }

      // Standalone arr.length (when not already inside arr.length - 1)
      if (
        !node.computed &&
        node.property.type === 'Identifier' &&
        node.property.name === 'length' &&
        !(parent && parent.type === 'BinaryExpression' && parent.operator === '-')
      ) {
        candidates.push({
          type: 'array_index',
          fnInfo,
          start: node.property.start,
          end: node.property.end,
          original: 'length',
          replacement: 'length - 1',
          line: getLineNumberAt(source, node.property.start),
        });
      }

      // .slice( <-> .splice( (non-mutating vs mutating trap)
      if (
        !node.computed &&
        node.property.type === 'Identifier' &&
        (node.property.name === 'slice' || node.property.name === 'splice')
      ) {
        candidates.push({
          type: 'array_index',
          fnInfo,
          start: node.property.start,
          end: node.property.end,
          original: node.property.name,
          replacement: node.property.name === 'slice' ? 'splice' : 'slice',
          line: getLineNumberAt(source, node.property.start),
        });
      }
    },
    CallExpression(nodePath) {
      const { node } = nodePath;
      // arr.at(-1) -> arr[-1] (negative indexing trap)
      if (
        node.callee &&
        node.callee.type === 'MemberExpression' &&
        !node.callee.computed &&
        node.callee.property &&
        node.callee.property.name === 'at' &&
        node.arguments.length === 1
      ) {
        const argText = source.slice(node.arguments[0].start, node.arguments[0].end);
        candidates.push({
          type: 'array_index',
          fnInfo,
          start: node.callee.object.end,
          end: node.end,
          original: source.slice(node.callee.object.end, node.end),
          replacement: `[${argText}]`,
          line: getLineNumberAt(source, node.callee.property.start),
        });
      }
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

  // Shuffle allowedTypes so every eligible category gets picked randomly instead of always favoring the first item ('syntax').
  // When allowFallback is true, also fall back across ALL remaining bug types so students never get blocked on valid JS files!
  const shuffledAllowed = shuffle(allowedTypes);
  const shuffledAll = shuffle(DEFAULT_ALLOWED_BUG_TYPES);
  const primaryList = preferredType ? [preferredType] : shuffledAllowed;
  const searchOrder = allowFallback
    ? [...new Set([...primaryList, ...shuffledAllowed, ...shuffledAll])]
    : [...new Set(primaryList)];

  for (let i = 0; i < searchOrder.length; i += 1) {
    const type = searchOrder[i];
    const matches = shuffle(functions.flatMap((fn) => collectCandidatesForType(source, fn, type)));
    if (matches.length === 0) continue;

    const shouldReparse = BUG_TYPES[type] ? BUG_TYPES[type].reparse : true;
    // Try shuffled candidates until one applies and passes validation cleanly
    for (let j = 0; j < matches.length; j += 1) {
      const picked = matches[j];
      try {
        const result = applyCandidate(source, picked, shouldReparse);
        if (result.mutatedSource === source) continue;

        // Guarantee intentional syntax mutations genuinely fail parsing
        if (type === 'syntax') {
          let actuallyInvalid = false;
          try {
            parseJavaScript(result.mutatedSource);
          } catch {
            actuallyInvalid = true;
          }
          if (!actuallyInvalid) continue;
        }

        return {
          ok: true,
          ...result,
          requestedType: preferredType || null,
          usedFallback: Boolean(
            (preferredType && type !== preferredType) || !allowedTypes.includes(type)
          ),
        };
      } catch {
        // Rare edge-case re-parse failure — try the next candidate
      }
    }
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
