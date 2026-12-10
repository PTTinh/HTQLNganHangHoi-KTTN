import { test } from 'node:test';
import assert from 'node:assert/strict';
import { acknowledgeAnswers, buildAttemptDraft, draftKeyFor, getWriteSessionId } from '../src/utils/examSession.js';

test('drafts are isolated by account and attempt', () => {
  assert.notEqual(draftKeyFor(1, 8), draftKeyFor(2, 8));
  assert.notEqual(draftKeyFor(1, 8), draftKeyFor(1, 9));
});

test('same browser resumes its device id across reloads while accounts remain separate', () => {
  const data = new Map();
  const storage = { getItem: (k) => data.get(k), setItem: (k, v) => data.set(k, v) };
  const first = getWriteSessionId(storage, 1);
  assert.equal(first, getWriteSessionId(storage, 1));
  assert.notEqual(first, getWriteSessionId(storage, 2));
});

test('only acknowledged changes are removed and newer in-flight edits retain the new base version', () => {
  const pending = { 1: { selected_option_id: 3, is_flagged: true, base_version: 0 }, 2: { selected_option_id: 5, is_flagged: false, base_version: 0 }, 3: { selected_option_id: null, is_flagged: false, base_version: 0 } };
  const sent = [{ question_id: 1, selected_option_id: 2, is_flagged: true }, { question_id: 2, selected_option_id: 5, is_flagged: false }, { question_id: 3, selected_option_id: null, is_flagged: false }];
  const next = acknowledgeAnswers(pending, { 1: 1, 2: 1 }, sent);
  assert.deepEqual(next[1], { selected_option_id: 3, is_flagged: true, base_version: 1 });
  assert.equal(next[2], undefined);
  assert.deepEqual(next[3], pending[3]);
  assert.equal(pending[1].base_version, 0);
});

test('retained draft records display order only for unsynced and conflicted questions', () => {
  const paper = { attempt_id: 17, questions: [
    { question_id: 9, question_order: 1 }, { question_id: 5, question_order: 2 }, { question_id: 4, question_order: 3 },
  ] };
  const draft = buildAttemptDraft(paper, { 4: { is_flagged: true } }, { 9: { selected_option_id: 20 } });
  assert.equal(draft.attempt_id, 17);
  assert.deepEqual(draft.order, { 9: 1, 4: 3 });
});
