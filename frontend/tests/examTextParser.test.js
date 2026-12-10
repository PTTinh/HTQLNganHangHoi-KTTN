import assert from 'node:assert/strict';
import test from 'node:test';
import { findQuestionIndexAtOffset, parseTextToQuestions } from '../src/utils/examTextParser.js';

test('assigns the start of a parsed question to that question', () => {
  const { ranges } = parseTextToQuestions('Câu 1: Câu đầu\n*A. Đúng\nB. Sai\n\nCâu 2: Câu sau\nA. Sai\n*B. Đúng');
  const secondQuestionStart = ranges[1].startOffset;

  assert.equal(findQuestionIndexAtOffset(secondQuestionStart - 1, ranges), 0);
  assert.equal(findQuestionIndexAtOffset(secondQuestionStart, ranges), 1);
});
