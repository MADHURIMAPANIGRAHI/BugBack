// Mirrors server/src/constants/bugTypes.js — single source of truth on the client

export const BUG_TYPES = {
  syntax: {
    key: 'syntax',
    label: 'Syntax bug',
    shortLabel: 'Syntax',
    group: 'Bug0',
    description: 'Missing closing parenthesis or brace (intentionally unparseable).',
    reparse: false,
    popular: true,
  },
  logical: {
    key: 'logical',
    label: 'Logical bug',
    shortLabel: 'Logical',
    group: 'Bug0',
    description: 'Swaps && with || inside a condition.',
    reparse: true,
  },
  unit_boundary: {
    key: 'unit_boundary',
    label: 'Unit-level / Boundary bug',
    shortLabel: 'Boundary',
    group: 'Bug0',
    description: 'Off-by-one comparison swap (< with <=, or > with >=).',
    reparse: true,
  },
  functional: {
    key: 'functional',
    label: 'Functional bug',
    shortLabel: 'Functional',
    group: 'Bug0',
    description: 'Flips true/false or swaps + with - so behavior changes.',
    reparse: true,
  },
  data: {
    key: 'data',
    label: 'Data / Equality bug',
    shortLabel: 'Data',
    group: 'Bug0',
    description: 'Swaps === with !== or == (equality / type coercion error).',
    reparse: true,
  },
  assignment_in_condition: {
    key: 'assignment_in_condition',
    label: 'Assignment in condition',
    shortLabel: 'Assign in if',
    group: 'College JS',
    description: 'Changes === or == to = inside an if/while condition.',
    reparse: true,
  },
  loop_bug: {
    key: 'loop_bug',
    label: 'Loop bug',
    shortLabel: 'Loop',
    group: 'College JS',
    description: 'Changes for-loop step (++/--, +=/-=) or start index (0 to 1).',
    reparse: true,
  },
  return_bug: {
    key: 'return_bug',
    label: 'Missing return value',
    shortLabel: 'Return',
    group: 'College JS',
    description: 'Changes return expr; to return; so the function returns undefined.',
    reparse: true,
  },
  array_index: {
    key: 'array_index',
    label: 'Array index / length bug',
    shortLabel: 'Array index',
    group: 'College JS',
    description: 'Swaps arr.length - 1 with arr.length or [0] with [1].',
    reparse: true,
  },
  async_await: {
    key: 'async_await',
    label: 'Missing await bug',
    shortLabel: 'Async/await',
    group: 'College JS',
    description: 'Removes await before an async call inside an async function.',
    reparse: true,
  },
};

export const BUG_TYPE_LIST = Object.values(BUG_TYPES);
export const BUG_TYPE_KEYS = Object.keys(BUG_TYPES);
export const BUG0_TYPES = BUG_TYPE_LIST.filter((t) => t.group === 'Bug0');
export const COLLEGE_JS_TYPES = BUG_TYPE_LIST.filter((t) => t.group === 'College JS');

export const DEFAULT_ALLOWED_BUG_TYPES = [
  'syntax',
  'logical',
  'unit_boundary',
  'functional',
  'data',
  'assignment_in_condition',
  'loop_bug',
  'return_bug',
  'array_index',
  'async_await',
];
