import test from 'node:test';
import assert from 'node:assert/strict';
import { checkExamStructure, saveExam } from '../src/utils/examStructure.js';

const row = {category_id: 3, difficulty: 'apply', question_count: 5, score_per_question: 1};
function harness(type, ids, rows) {
  const calls = [];
  let id;
  let failPut = true;
  let available = false;
  const api = {
    async post(url) {
      calls.push(['POST', url]);
      if (url.endsWith('/check')) return {data: {is_valid: available, rows: [
        {is_ok:available, difficulty:'apply', required_count:5, available_count:3},
      ]}};
      return {data: {exam: {id:42}}};
    },
    async put(url) {
      calls.push(['PUT', url]);
      if (failPut) { failPut = false; throw new Error('Lưu cấu trúc thất bại'); }
    },
  };
  const check = () => checkExamStructure(api, {type, ids, rows, invalidPositions:[], categories:[{value:3}], subjectId:1});
  const save = () => saveExam(api, {id, values:{exam_type:type,total_score_scale:10}, ids, rows,
    onCreated: value => { id = value; }, validateStructure: async () => !Object.keys((await check()).errors).length,
  });
  return {calls, save, check, allow: () => { available = true; }};
}

test('an empty fixed exam never creates a record', async () => {
  const h = harness('fixed', [], []);
  assert.equal(await h.save(), false);
  assert.deepEqual(h.calls, []);
});

test('invalid matrix cells and unavailable stock prevent creation', async () => {
  const h = harness('matrix', [], [{...row, question_count:0, score_per_question:0, difficulty:'', category_id:null}]);
  assert.equal(Object.keys((await h.check()).errors).length, 4);
  assert.equal(await h.save(), false);
  assert.deepEqual(h.calls, []);
  const shortage = harness('matrix', [], [row]);
  assert.equal(await shortage.save(), false);
  assert.deepEqual(shortage.calls, [['POST','/teacher/exams/matrix/check']]);
});

for (const type of ['fixed','matrix']) {
  test(`${type}: retry after a structure write fails reuses the newly created exam`, async () => {
    const h = harness(type, [3], [row]);
    h.allow();
    await assert.rejects(h.save());
    assert.equal(await h.save(), true);
    const structure = type === 'fixed' ? 'questions' : 'matrix';
    assert.deepEqual(h.calls.filter(([,url]) => !url.endsWith('/check')), [
      ['POST','/teacher/exams'], ['PUT',`/teacher/exams/42/${structure}`],
      ['PUT','/teacher/exams/42'], ['PUT',`/teacher/exams/42/${structure}`],
    ]);
  });
}
