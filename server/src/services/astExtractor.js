const parser = require('@babel/parser');
const traverse = require('@babel/traverse').default;

function parseJavaScript(source) {
  return parser.parse(source, {
    sourceType: 'unambiguous',
    errorRecovery: false,
    plugins: ['jsx', 'optionalChaining', 'nullishCoalescingOperator'],
  });
}

function getFunctionName(path) {
  const { node, parent } = path;
  if (node.id && node.id.name) return node.id.name;
  if (parent && parent.type === 'VariableDeclarator' && parent.id && parent.id.name) {
    return parent.id.name;
  }
  if (parent && parent.type === 'ObjectProperty' && parent.key) {
    return parent.key.name || parent.key.value || 'anonymous';
  }
  if (parent && parent.type === 'AssignmentExpression' && parent.left && parent.left.name) {
    return parent.left.name;
  }
  return 'anonymous';
}

function extractFunctions(source) {
  const ast = parseJavaScript(source);
  const functions = [];

  traverse(ast, {
    'FunctionDeclaration|FunctionExpression|ArrowFunctionExpression'(path) {
      const { node } = path;
      // Focus on functions with a real block body and line info
      if (!node.body || node.body.type !== 'BlockStatement') return;
      if (!node.loc || typeof node.start !== 'number' || typeof node.end !== 'number') return;

      functions.push({
        name: getFunctionName(path),
        start: node.start,
        end: node.end,
        startLine: node.loc.start.line,
        endLine: node.loc.end.line,
        async: Boolean(node.async),
        path,
      });
    },
  });

  return { ast, functions };
}

module.exports = { parseJavaScript, extractFunctions };
