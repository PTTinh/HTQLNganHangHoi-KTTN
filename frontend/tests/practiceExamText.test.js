import assert from 'node:assert/strict';
import test from 'node:test';
import { parsePracticeExam, serializePracticeExam } from '../src/utils/practiceExamText.js';

const importedQuestion = {
  temp_id: 'imported-1',
  question_number: 1,
  source_page: 2,
  content: 'Chọn đáp án cho $x^2$.\n<img src="/storage/practice/photo.png">\nA. Dòng liệt kê\nCâu 12. Trích dẫn',
  options: ['A', 'B', 'C', 'D', 'E', 'CÓ"\\]'].map((label, index) => ({
    label,
    content: 'Phương án ' + (index + 1),
    is_correct: index === 5,
  })),
  explanation: 'Dòng đầu\n\\frac{1}{2}\nCâu 2: Xem ví dụ',
};

test('preserves imported fields and custom option labels through an editor round trip', () => {
  const serialized = serializePracticeExam([importedQuestion]);
  const parsed = parsePracticeExam(serialized.text, [importedQuestion]);

  assert.equal(parsed.error, '');
  assert.deepEqual(parsed.questions, [importedQuestion]);
  assert.equal(parsed.ranges[0].endOffset, serialized.text.length);
});

test('keeps the source page when another question is inserted in front', () => {
  const original = serializePracticeExam([importedQuestion]).text.replace('Câu 1:', 'Câu 2:');
  const parsed = parsePracticeExam('Câu 1: Câu mới\n*A. Đúng\nF. Sai\n\n' + original, [importedQuestion]);

  assert.equal(parsed.error, '');
  assert.equal(parsed.questions[0].options[1].label, 'F');
  assert.equal(parsed.questions[1].source_page, 2);
  assert.equal(parsed.questions[1].temp_id, 'imported-1');
  assert.ok(parsed.text.slice(parsed.ranges[1].startOffset).startsWith('Câu 2:'));
});

test('rejects malformed text without returning a partial draft', () => {
  const first = serializePracticeExam([importedQuestion]).text;
  const parsed = parsePracticeExam(first + '\n\nCâu 2. Câu mới\n*A. Đúng\nF. Sai', [importedQuestion]);

  assert.match(parsed.error, /Cú pháp không hợp lệ/);
  assert.equal(parsed.questions, undefined);
});
