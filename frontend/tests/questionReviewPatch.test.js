import test from 'node:test';
import assert from 'node:assert/strict';
import { patchReviewedQuestion } from '../src/utils/questionReviewPatch.js';
import { parseTextToQuestions } from '../src/utils/examTextParser.js';

const text = 'Câu 1: Giá trị $x$?\n*A. 1\nB. 2\nLời giải: Theo giả thiết.\n\nCâu 2: Giữ nguyên?\nA. Sai\n*B. Đúng';
const questions = parseTextToQuestions(text).questions.map((question, index) => ({ ...question, source_page: index + 4, category_id: 10 }));

test('accepted AI edits update the live text and preserve metadata and other questions', () => {
  const result = patchReviewedQuestion(text, questions, 0, 'content', 'Tính giá trị $x$ theo giả thiết?', 10);
  assert.ok(result);
  assert.equal(result.questions[0].content, 'Tính giá trị $x$ theo giả thiết?');
  assert.equal(result.questions[0].source_page, 4);
  assert.equal(result.questions[0].category_id, 10);
  assert.ok(result.text.endsWith(text.slice(text.indexOf('Câu 2:'))));
});

test('option revisions keep the correct option and reach the live editor', () => {
  const options = questions[0].options.map((option, i) => i === 1 ? { ...option, content: '3' } : option);
  const result = patchReviewedQuestion(text, questions, 0, 'options', options, 10);
  assert.equal(result.questions[0].options[1].content, '3');
  assert.equal(result.questions[0].options[0].is_correct, true);
});

test('AI text introducing another question is rejected without altering the draft', () => {
  assert.equal(patchReviewedQuestion(text, questions, 0, 'content', 'Nội dung\nCâu 3: Lỗi cấu trúc', 10), null);
});
