const { parseJavaScript } = require('../../src/services/astExtractor');
const { createMutation } = require('../../src/services/mutationService');

describe('mutationService', () => {
  test('plants logical bug (&& <-> ||) and keeps valid syntax', () => {
    const source = 'function f(a, b) {\n  if (a > 1 && b > 2) return true;\n  return false;\n}';
    const mutation = createMutation(source, { preferredType: 'logical', allowFallback: false });
    expect(mutation.ok).toBe(true);
    expect(mutation.answerType).toBe('logical');
    expect(mutation.answerLine).toBe(2);
    expect(mutation.mutatedFunction).toMatch(/(\|\||!\(a > 1 && b > 2\))/);
    expect(() => parseJavaScript(mutation.mutatedSource)).not.toThrow();
  });

  test('plants unit_boundary bug (< <-> <=) and ignores operators inside strings', () => {
    const source = 'function f(x) {\n  const label = "a < b";\n  return x < 5;\n}';
    const mutation = createMutation(source, { preferredType: 'unit_boundary', allowFallback: false });
    expect(mutation.ok).toBe(true);
    expect(mutation.answerType).toBe('unit_boundary');
    expect(mutation.answerLine).toBe(3);
    expect(mutation.mutatedFunction).toContain('"a < b"');
    expect(mutation.mutatedFunction).toContain('x <= 5');
    expect(() => parseJavaScript(mutation.mutatedSource)).not.toThrow();
  });

  test('plants functional bug (true <-> false or + <-> -)', () => {
    const source = 'function f() {\n  return true;\n}';
    const mutation = createMutation(source, { preferredType: 'functional', allowFallback: false });
    expect(mutation.ok).toBe(true);
    expect(mutation.answerType).toBe('functional');
    expect(mutation.mutatedFunction).toContain('return false;');
    expect(() => parseJavaScript(mutation.mutatedSource)).not.toThrow();
  });

  test('plants data bug (=== <-> == / !==)', () => {
    const source = 'function f(a, b) {\n  return a === b;\n}';
    const mutation = createMutation(source, { preferredType: 'data', allowFallback: false });
    expect(mutation.ok).toBe(true);
    expect(mutation.answerType).toBe('data');
    expect(mutation.mutatedFunction).toContain('a == b');
    expect(() => parseJavaScript(mutation.mutatedSource)).not.toThrow();
  });

  test('plants syntax bug that intentionally fails re-parse', () => {
    const source = 'function f(x) {\n  if (x > 0) {\n    return x;\n  }\n}';
    const mutation = createMutation(source, { preferredType: 'syntax', allowFallback: false });
    expect(mutation.ok).toBe(true);
    expect(mutation.answerType).toBe('syntax');
    expect(() => parseJavaScript(mutation.mutatedSource)).toThrow();
  });

  test('plants assignment_in_condition bug (if x === 5 -> if x = 5)', () => {
    const source = 'function f(x) {\n  if (x === 5) return true;\n  return false;\n}';
    const mutation = createMutation(source, {
      preferredType: 'assignment_in_condition',
      allowFallback: false,
    });
    expect(mutation.ok).toBe(true);
    expect(mutation.answerType).toBe('assignment_in_condition');
    expect(mutation.mutatedFunction).toContain('if (x = 5)');
    expect(() => parseJavaScript(mutation.mutatedSource)).not.toThrow();
  });

  test('plants loop_bug in for loop', () => {
    const source = 'function f(arr) {\n  for (let i = 0; i < arr.length; i++) {\n    arr[i];\n  }\n}';
    const mutation = createMutation(source, { preferredType: 'loop_bug', allowFallback: false });
    expect(mutation.ok).toBe(true);
    expect(mutation.answerType).toBe('loop_bug');
    expect(mutation.answerLine).toBe(2);
    expect(() => parseJavaScript(mutation.mutatedSource)).not.toThrow();
  });

  test('plants return_bug (return expr -> return;)', () => {
    const source = 'function f(x) {\n  return x + 1;\n}';
    const mutation = createMutation(source, { preferredType: 'return_bug', allowFallback: false });
    expect(mutation.ok).toBe(true);
    expect(mutation.answerType).toBe('return_bug');
    expect(mutation.mutatedFunction).toContain('return;');
    expect(() => parseJavaScript(mutation.mutatedSource)).not.toThrow();
  });

  test('plants array_index bug (length - 1 -> length)', () => {
    const source = 'function f(items) {\n  return items.length - 1;\n}';
    const mutation = createMutation(source, { preferredType: 'array_index', allowFallback: false });
    expect(mutation.ok).toBe(true);
    expect(mutation.answerType).toBe('array_index');
    expect(mutation.mutatedFunction).toContain('items.length;');
    expect(() => parseJavaScript(mutation.mutatedSource)).not.toThrow();
  });

  test('plants async_await bug by removing await inside async function', () => {
    const source = 'async function f(load) {\n  const data = await load();\n  return data;\n}';
    const mutation = createMutation(source, { preferredType: 'async_await', allowFallback: false });
    expect(mutation.ok).toBe(true);
    expect(mutation.answerType).toBe('async_await');
    expect(mutation.mutatedFunction).toContain('const data = load();');
    expect(() => parseJavaScript(mutation.mutatedSource)).not.toThrow();
  });

  test('returns NO_ELIGIBLE_FUNCTION when file has no functions', () => {
    const mutation = createMutation('const x = 5;\nconsole.log(x);');
    expect(mutation.ok).toBe(false);
    expect(mutation.errorCode).toBe('NO_ELIGIBLE_FUNCTION');
  });

  test('returns NO_ELIGIBLE_MUTATION when allowFallback is false', () => {
    const source = 'function f() { return true; }';
    const mutation = createMutation(source, { preferredType: 'logical', allowFallback: false });
    expect(mutation.ok).toBe(false);
    expect(mutation.errorCode).toBe('NO_ELIGIBLE_MUTATION');
  });

  test('falls back to allowed type and flags usedFallback when enabled', () => {
    const source = 'function f() { return true; }';
    const mutation = createMutation(source, {
      preferredType: 'logical',
      allowedTypes: ['logical', 'functional'],
      allowFallback: true,
    });
    expect(mutation.ok).toBe(true);
    expect(mutation.answerType).toBe('functional');
    expect(mutation.usedFallback).toBe(true);
  });

  test('mutatedFunction slice excludes unrelated functions from the file', () => {
    const source = [
      'function helperSecret() {',
      '  const secret = 123;',
      '  return secret;',
      '}',
      '',
      'function target(x) {',
      '  return x > 10;',
      '}',
    ].join('\n');
    const mutation = createMutation(source, { preferredType: 'unit_boundary', allowFallback: false });
    expect(mutation.ok).toBe(true);
    expect(mutation.functionName).toBe('target');
    expect(mutation.startLine).toBe(6);
    expect(mutation.endLine).toBe(8);
    expect(mutation.mutatedFunction).not.toContain('helperSecret');
    expect(mutation.answerLine).toBe(7);
  });

  test('plants bugs cleanly inside JSX React components', () => {
    const source = [
      'function Greeting({ isReady, count }) {',
      '  if (isReady && count > 0) {',
      '    return <h1>Hello ({count})</h1>;',
      '  }',
      '  return null;',
      '}',
    ].join('\n');
    const mutation = createMutation(source, { preferredType: 'logical', allowFallback: false });
    expect(mutation.ok).toBe(true);
    expect(mutation.answerType).toBe('logical');
    expect(mutation.answerLine).toBe(2);
    expect(() => parseJavaScript(mutation.mutatedSource)).not.toThrow();
  });

  test('plants JSX boolean prop bug (disabled={false} -> disabled="false" or disabled={true})', () => {
    const source = [
      'function SaveButton() {',
      '  return <button disabled={false}>Save</button>;',
      '}',
    ].join('\n');
    const mutation = createMutation(source, { preferredType: 'functional', allowFallback: false });
    expect(mutation.ok).toBe(true);
    expect(mutation.answerType).toBe('functional');
    expect(mutation.mutatedFunction).toMatch(/disabled=("false"|\{true\})/);
    expect(() => parseJavaScript(mutation.mutatedSource)).not.toThrow();
  });

  test('plants array_index slice/splice and at(-1) traps', () => {
    const source = 'function last(arr) {\n  return arr.at(-1);\n}';
    const mutation = createMutation(source, { preferredType: 'array_index', allowFallback: false });
    expect(mutation.ok).toBe(true);
    expect(mutation.answerType).toBe('array_index');
    expect(mutation.mutatedFunction).toContain('arr[-1]');
    expect(() => parseJavaScript(mutation.mutatedSource)).not.toThrow();
  });

  test('plants unit_boundary bug on .trim() and Math.trunc()', () => {
    const source = 'function clean(s) {\n  return s.trim();\n}';
    const mutation = createMutation(source, { preferredType: 'unit_boundary', allowFallback: false });
    expect(mutation.ok).toBe(true);
    expect(mutation.answerType).toBe('unit_boundary');
    expect(mutation.mutatedFunction).toContain('return s;');
    expect(() => parseJavaScript(mutation.mutatedSource)).not.toThrow();
  });

  test('plants syntax bug on const initializer or duplicate param or unterminated string', () => {
    const source = 'function greet(name) {\n  return "Hello " + name;\n}';
    const mutation = createMutation(source, { preferredType: 'syntax', allowFallback: false });
    expect(mutation.ok).toBe(true);
    expect(mutation.answerType).toBe('syntax');
    expect(() => parseJavaScript(mutation.mutatedSource)).toThrow();
  });

  test('falls back across all 10 types when allowFallback is true and allowedTypes has no match', () => {
    const source = 'function greet(name) {\n  return "Hello " + name;\n}';
    const mutation = createMutation(source, {
      allowedTypes: ['logical'],
      allowFallback: true,
    });
    expect(mutation.ok).toBe(true);
    expect(mutation.usedFallback).toBe(true);
    expect(mutation.answerType).not.toBe('logical');
  });

  test('plants boolean indexOf trap (indexOf(x) !== -1 -> indexOf(x))', () => {
    const source = 'function has(arr, x) {\n  return arr.indexOf(x) !== -1;\n}';
    const mutation = createMutation(source, { preferredType: 'logical', allowFallback: false });
    expect(mutation.ok).toBe(true);
    expect(mutation.answerType).toBe('logical');
    expect(mutation.mutatedFunction).toContain('return arr.indexOf(x);');
    expect(() => parseJavaScript(mutation.mutatedSource)).not.toThrow();
  });

  test('plants arrow object return label trap (() => ({ a: 1 }) -> () => { a: 1 })', () => {
    const source = 'function wrapper() {\n  const make = () => ({ a: 1 });\n  return make;\n}';
    const mutation = createMutation(source, { preferredType: 'logical', allowFallback: false });
    expect(mutation.ok).toBe(true);
    expect(mutation.answerType).toBe('logical');
    expect(mutation.mutatedFunction).toContain('() => { a: 1 }');
    expect(() => parseJavaScript(mutation.mutatedSource)).not.toThrow();
  });

  test('plants Date reference equality trap (drops .getTime())', () => {
    const source = 'function sameDay(a, b) {\n  return a.getTime() === b.getTime();\n}';
    const mutation = createMutation(source, { preferredType: 'data', allowFallback: false });
    expect(mutation.ok).toBe(true);
    expect(mutation.answerType).toBe('data');
    expect(mutation.mutatedSource).not.toBe(source);
    expect(() => parseJavaScript(mutation.mutatedSource)).not.toThrow();
  });

  test('plants missing e.preventDefault() functional bug', () => {
    const source = 'function onSubmit(e) {\n  e.preventDefault();\n}';
    const mutation = createMutation(source, { preferredType: 'functional', allowFallback: false });
    expect(mutation.ok).toBe(true);
    expect(mutation.answerType).toBe('functional');
    expect(mutation.mutatedFunction).not.toContain('preventDefault');
    expect(() => parseJavaScript(mutation.mutatedSource)).not.toThrow();
  });

  test('plants missing key prop inside JSX .map()', () => {
    const source = [
      'function List({ items }) {',
      '  return items.map((item) => <li key={item.id}>{item.name}</li>);',
      '}',
    ].join('\n');
    const mutation = createMutation(source, { preferredType: 'functional', allowFallback: false });
    expect(mutation.ok).toBe(true);
    expect(mutation.answerType).toBe('functional');
    expect(mutation.mutatedFunction).not.toContain('key=');
    expect(() => parseJavaScript(mutation.mutatedSource)).not.toThrow();
  });

  test('plants SVG camelCase bug (strokeWidth -> stroke-width)', () => {
    const source = [
      'function LineIcon() {',
      '  return <svg><line strokeWidth={2} /></svg>;',
      '}',
    ].join('\n');
    const mutation = createMutation(source, { preferredType: 'functional', allowFallback: false });
    expect(mutation.ok).toBe(true);
    expect(mutation.answerType).toBe('functional');
    expect(mutation.mutatedFunction).toContain('stroke-width');
    expect(() => parseJavaScript(mutation.mutatedSource)).not.toThrow();
  });

  test('plants missing catch/finally syntax bug inside try/catch', () => {
    const source = [
      'function runSafe(fn) {',
      '  try {',
      '    fn();',
      '  } catch (err) {',
      '    return err;',
      '  }',
      '}',
    ].join('\n');
    const mutation = createMutation(source, { preferredType: 'syntax', allowFallback: false });
    expect(mutation.ok).toBe(true);
    expect(mutation.answerType).toBe('syntax');
    expect(() => parseJavaScript(mutation.mutatedSource)).toThrow();
  });

  test('plants logical operator precedence bug ((a + b) / 2 -> a + b / 2)', () => {
    const source = 'function avg(a, b) {\n  return (a + b) / 2;\n}';
    const mutation = createMutation(source, { preferredType: 'logical', allowFallback: false });
    expect(mutation.ok).toBe(true);
    expect(mutation.answerType).toBe('logical');
    expect(mutation.mutatedFunction).toContain('a + b / 2');
    expect(() => parseJavaScript(mutation.mutatedSource)).not.toThrow();
  });

  test('plants switch statement fall-through logical bug (removes break;)', () => {
    const source = [
      'function label(n) {',
      '  let out = "";',
      '  switch (n) {',
      '    case 1:',
      '      out = "one";',
      '      break;',
      '    default:',
      '      out = "other";',
      '  }',
      '  return out;',
      '}',
    ].join('\n');
    const mutation = createMutation(source, { preferredType: 'logical', allowFallback: false });
    expect(mutation.ok).toBe(true);
    expect(mutation.answerType).toBe('logical');
    expect(() => parseJavaScript(mutation.mutatedSource)).not.toThrow();
  });

  test('plants shadowed variable logical bug (x = 1 -> let x = 1)', () => {
    const source = [
      'function shadow(flag) {',
      '  let total = 0;',
      '  if (flag) {',
      '    total = 10;',
      '  }',
      '  return total;',
      '}',
    ].join('\n');
    const mutation = createMutation(source, { preferredType: 'logical', allowFallback: false });
    expect(mutation.ok).toBe(true);
    expect(mutation.answerType).toBe('logical');
    expect(() => parseJavaScript(mutation.mutatedSource)).not.toThrow();
  });

  test('plants nullish coalescing falsy coercion data bug (?? -> ||)', () => {
    const source = 'function getPort(cfg) {\n  return cfg.port ?? 3000;\n}';
    const mutation = createMutation(source, { preferredType: 'data', allowFallback: false });
    expect(mutation.ok).toBe(true);
    expect(mutation.answerType).toBe('data');
    expect(mutation.mutatedFunction).toContain('||');
    expect(() => parseJavaScript(mutation.mutatedSource)).not.toThrow();
  });

  test('plants optional chaining removal unit_boundary bug (?. -> .)', () => {
    const source = 'function getName(user) {\n  return user?.name;\n}';
    const mutation = createMutation(source, { preferredType: 'unit_boundary', allowFallback: false });
    expect(mutation.ok).toBe(true);
    expect(mutation.answerType).toBe('unit_boundary');
    expect(mutation.mutatedFunction).toContain('user.name');
    expect(() => parseJavaScript(mutation.mutatedSource)).not.toThrow();
  });

  test('plants for...of to for...in loop bug', () => {
    const source = 'function sumAll(nums) {\n  let t = 0;\n  for (const n of nums) { t += n; }\n  return t;\n}';
    const mutation = createMutation(source, { preferredType: 'loop_bug', allowFallback: false });
    expect(mutation.ok).toBe(true);
    expect(mutation.answerType).toBe('loop_bug');
    expect(mutation.mutatedFunction).toContain('for (const n in nums)');
    expect(() => parseJavaScript(mutation.mutatedSource)).not.toThrow();
  });
});
