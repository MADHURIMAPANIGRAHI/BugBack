const { parseJavaScript, extractFunctions } = require('../../src/services/astExtractor');

describe('astExtractor', () => {
  const validCode = [
    "function hello() { return 'world'; }",
    '',
    'async function asyncHello(load) { return await load(); }',
    '',
    'const check = (x) => {',
    '  if (x > 2) {',
    '    return true;',
    '  }',
    '  return false;',
    '};',
  ].join('\n');

  test('parseJavaScript returns a Babel AST File node directly', () => {
    const ast = parseJavaScript(validCode);
    expect(ast).toBeDefined();
    expect(ast.type).toBe('File');
  });

  test('parseJavaScript throws on invalid syntax', () => {
    expect(() => parseJavaScript('function broken( { return 1;')).toThrow();
  });

  test('extractFunctions finds named, async, and arrow block functions', () => {
    const { functions } = extractFunctions(validCode);
    const names = functions.map((f) => f.name);
    expect(names).toEqual(expect.arrayContaining(['hello', 'asyncHello', 'check']));

    const asyncFn = functions.find((f) => f.name === 'asyncHello');
    expect(asyncFn.async).toBe(true);
  });

  test('extractFunctions returns empty list when file has no functions', () => {
    const { functions } = extractFunctions('const x = 1;\nconsole.log(x);');
    expect(functions).toHaveLength(0);
  });

  test('extractFunctions reports accurate startLine and endLine', () => {
    const oneLine = 'function foo() { return 1; }';
    const { functions } = extractFunctions(oneLine);
    expect(functions[0].startLine).toBe(1);
    expect(functions[0].endLine).toBe(1);

    const multiLine = ['function bar() {', '  const a = 1;', '  return a;', '}'].join('\n');
    const multiResult = extractFunctions(multiLine);
    expect(multiResult.functions[0].startLine).toBe(1);
    expect(multiResult.functions[0].endLine).toBe(4);
  });
});
