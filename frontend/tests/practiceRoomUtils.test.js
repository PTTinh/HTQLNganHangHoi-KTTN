import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildDeckSubmissionAnswers,
  evaluateMistakesPractice,
  filterPracticeEntries,
  findOptionByShortcutKey,
  normalizePracticeQuestions,
  shufflePracticeQuestions,
} from '../src/utils/practiceRoomUtils.js';

test('normalizePracticeQuestions preserves shuffled deck question_idx and normalizes options', () => {
  const raw = [
    {
      question_idx: 4,
      content: 'Câu hỏi đã trộn',
      explanation: 'Giải thích',
      options: [
        { label: 'b', content: 'Đáp án B', is_correct: false },
        { id: 99, label: 'a', content: 'Đáp án A', is_correct: true },
      ],
    },
    {
      content: 'Câu không có question_idx',
      options: [{ content: 'Lựa chọn 1', is_correct: 1 }],
    },
  ];

  const normalized = normalizePracticeQuestions(raw, { mode: 'deck' });
  assert.equal(normalized.length, 2);
  assert.equal(normalized[0].question_idx, 4);
  assert.equal(normalized[0].options[0].label, 'B');
  assert.equal(normalized[0].options[0].id, '0_B_0');
  assert.equal(normalized[0].options[1].id, 99);
  assert.equal(normalized[0].options[1].is_correct, true);
  assert.equal(normalized[1].question_idx, 1);
  assert.equal(normalized[1].options[0].label, 'A');
  assert.equal(normalized[1].options[0].is_correct, true);
});

test('normalizePracticeQuestions assigns sequential indices and preserves subject in mistakes mode', () => {
  const raw = [
    {
      question_idx: 99,
      subject: 'Toán rời rạc',
      content: 'Câu sai 1',
      options: [
        { id: 10, label: 'A', content: 'Sai', is_correct: false },
        { id: 11, label: 'B', content: 'Đúng', is_correct: true },
      ],
    },
    {
      subject: 'Cơ sở dữ liệu',
      content: 'Câu sai 2',
      options: [],
    },
  ];

  const normalized = normalizePracticeQuestions(raw, { mode: 'mistakes' });
  assert.equal(normalized[0].question_idx, 0);
  assert.equal(normalized[0].subject, 'Toán rời rạc');
  assert.equal(normalized[1].question_idx, 1);
  assert.equal(normalized[1].subject, 'Cơ sở dữ liệu');
});

test('shufflePracticeQuestions does not mutate input and preserves labels and correctness', () => {
  const input = [
    {
      question_idx: 0,
      content: 'Q1',
      explanation: '',
      subject: null,
      options: [
        { id: 1, label: 'A', content: 'Opt A', is_correct: true },
        { id: 2, label: 'B', content: 'Opt B', is_correct: false },
        { id: 3, label: 'C', content: 'Opt C', is_correct: false },
      ],
    },
    {
      question_idx: 1,
      content: 'Q2',
      explanation: '',
      subject: null,
      options: [
        { id: 4, label: 'A', content: 'Opt A2', is_correct: false },
        { id: 5, label: 'B', content: 'Opt B2', is_correct: true },
      ],
    },
  ];

  const snapshot = structuredClone(input);
  let seed = 0.23;
  const rng = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };

  const shuffled = shufflePracticeQuestions(input, rng);
  assert.deepEqual(input, snapshot);
  assert.equal(shuffled.length, 2);

  const byIdx = new Map(shuffled.map((q) => [q.question_idx, q]));
  assert.ok(byIdx.has(0));
  assert.ok(byIdx.has(1));

  const q0Correct = byIdx.get(0).options.find((o) => o.is_correct);
  assert.equal(q0Correct?.label, 'A');
  assert.equal(byIdx.get(0).options.map((o) => o.label).sort().join(','), 'A,B,C');
});

test('buildDeckSubmissionAnswers includes every question even when zero answers are selected', () => {
  const questions = [{ question_idx: 3 }, { question_idx: 0 }, { question_idx: 2 }];

  assert.deepEqual(buildDeckSubmissionAnswers(questions, {}), [
    { question_idx: 3, selected_label: null },
    { question_idx: 0, selected_label: null },
    { question_idx: 2, selected_label: null },
  ]);

  assert.deepEqual(buildDeckSubmissionAnswers(questions, { 0: 'C' }), [
    { question_idx: 3, selected_label: null },
    { question_idx: 0, selected_label: 'C' },
    { question_idx: 2, selected_label: null },
  ]);
});

test('evaluateMistakesPractice computes score on scale 10 and per-question outcomes', () => {
  const questions = [
    {
      question_idx: 0,
      content: 'Q1',
      explanation: 'Exp 1',
      options: [
        { label: 'A', content: '1', is_correct: true },
        { label: 'B', content: '2', is_correct: false },
      ],
    },
    {
      question_idx: 1,
      content: 'Q2',
      explanation: 'Exp 2',
      options: [
        { label: 'A', content: '3', is_correct: false },
        { label: 'B', content: '4', is_correct: true },
      ],
    },
    {
      question_idx: 2,
      content: 'Q3',
      explanation: '',
      options: [
        { label: 'A', content: '5', is_correct: false },
        { label: 'C', content: '6', is_correct: true },
      ],
    },
  ];

  const result = evaluateMistakesPractice(questions, { 0: 'A', 1: 'A' });
  assert.equal(result.scale, 10);
  assert.equal(result.total_questions, 3);
  assert.equal(result.correct_count, 1);
  assert.equal(result.score, 3.33);
  assert.equal(result.evaluated[0].is_correct, true);
  assert.equal(result.evaluated[1].is_correct, false);
  assert.equal(result.evaluated[1].correct_label, 'B');
  assert.equal(result.evaluated[2].selected_label, null);
  assert.equal(result.evaluated[2].is_correct, false);
});

test('filterPracticeEntries filters outcomes while preserving originalIndex', () => {
  const questions = [
    { question_idx: 10 },
    { question_idx: 20 },
    { question_idx: 30 },
  ];
  const evaluationMap = {
    10: { question_idx: 10, is_correct: true },
    20: { question_idx: 20, is_correct: false },
    30: { question_idx: 30, is_correct: true },
  };

  const all = filterPracticeEntries(questions, evaluationMap, 'all');
  const correct = filterPracticeEntries(questions, evaluationMap, 'correct');
  const wrong = filterPracticeEntries(questions, evaluationMap, 'wrong');

  assert.equal(all.length, 3);
  assert.deepEqual(
    correct.map((entry) => entry.originalIndex),
    [0, 2],
  );
  assert.deepEqual(
    wrong.map((entry) => entry.originalIndex),
    [1],
  );
});

test('findOptionByShortcutKey matches A-F by option label first and 1-6 by display position', () => {
  const shuffledOptions = [
    { label: 'B', content: 'Option B' },
    { label: 'D', content: 'Option D' },
    { label: 'A', content: 'Option A' },
    { label: 'C', content: 'Option C' },
  ];

  assert.equal(findOptionByShortcutKey(shuffledOptions, 'a')?.label, 'A');
  assert.equal(findOptionByShortcutKey(shuffledOptions, 'A')?.label, 'A');
  assert.equal(findOptionByShortcutKey(shuffledOptions, '1')?.label, 'B');
  assert.equal(findOptionByShortcutKey(shuffledOptions, '4')?.label, 'C');
  assert.equal(findOptionByShortcutKey(shuffledOptions, '6'), null);
  assert.equal(findOptionByShortcutKey(shuffledOptions, 'x'), null);
});
