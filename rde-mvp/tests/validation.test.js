const test = require('node:test');
const assert = require('node:assert/strict');

function sanitizeText(value) {
  return value.replace(/[\u0000-\u001F\u007F]/g, '').trim();
}

function requireString(value, fieldName) {
  if (typeof value !== 'string') {
    return { error: `${fieldName} is required and must be a non-empty string.` };
  }
  const sanitized = sanitizeText(value);
  if (sanitized.length === 0) {
    return { error: `${fieldName} is required and must be a non-empty string.` };
  }
  return { value: sanitized };
}

function parseId(value, fieldName) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    return { error: `${fieldName} must be a positive integer.` };
  }
  return { value: parsed };
}

test('sanitizeText trims and removes control characters', () => {
  assert.equal(sanitizeText('  hello\n\tworld  '), 'helloworld');
});

test('requireString rejects empty strings after sanitization', () => {
  assert.equal(requireString(' \n\t ', 'name').error, 'name is required and must be a non-empty string.');
});

test('requireString returns sanitized value for valid input', () => {
  assert.deepEqual(requireString('  Program A\n', 'name'), { value: 'Program A' });
});

test('parseId accepts positive integer values', () => {
  assert.deepEqual(parseId('42', 'projectId'), { value: 42 });
});

test('parseId rejects non-positive or invalid integer values', () => {
  assert.equal(parseId('0', 'projectId').error, 'projectId must be a positive integer.');
  assert.equal(parseId('abc', 'projectId').error, 'projectId must be a positive integer.');
});
