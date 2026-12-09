import assert from 'node:assert/strict';
import test from 'node:test';
import { loginPath, returnPath } from '../src/utils/returnPath.js';

test('a login round trip retains the permitted route, search and fragment', () => {
  const location = { pathname: '/teacher/exams', search: '?status=draft', hash: '#results' };
  const from = new URL(loginPath(location), 'https://school.test').searchParams.get('from');
  assert.equal(returnPath(from, 'teacher'), '/teacher/exams?status=draft#results');
  assert.equal(returnPath(from, 'admin'), '/teacher/exams?status=draft#results');
  assert.equal(returnPath('/profile?tab=email', 'student'), '/profile?tab=email');
});

test('a student returns to their dashboard for external or unauthorized destinations', () => {
  for (const from of [null, '//other.test/student', 'https://other.test', '/teacher/exams', '/student/../admin/users']) {
    assert.equal(returnPath(from, 'student'), '/student/dashboard');
  }
});
