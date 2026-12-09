import assert from 'node:assert/strict';
import test from 'node:test';
import {
  savePracticeDraft, restorePracticeDraft, clearPracticeDraft, practiceSignature, practiceDraftKey,
  buildDeckSubmissionAnswers,
  evaluateMistakesPractice,
  finishPracticeSession,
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

const practiceSource = [
  { question_idx: 0, content: 'Đạo hàm', options: [{label: 'A', content: '2x'}, {label: 'B', content: 'x'}] },
  { question_idx: 1, content: 'Tích phân', options: [{label: 'A', content: '1'}, {label: 'B', content: '2'}] },
];

function draftFixture() {
  const entries = new Map();
  const storage = { setItem: entries.set.bind(entries), getItem: entries.get.bind(entries), removeItem: entries.delete.bind(entries) };
  const key = practiceDraftKey(7, 11);
  const source = normalizePracticeQuestions(practiceSource);
  const questions = shufflePracticeQuestions(source, () => 0);
  savePracticeDraft(storage, key, practiceSignature(source), questions, {1: 'B'}, {0: true}, 1);
  return { storage, key, source, questions };
}

test('reload restores both shuffled orders, selection, flag and active question from fresh data', () => {
  const { storage, key, source, questions } = draftFixture();
  const fresh = source.toReversed();
  const restored = restorePracticeDraft(storage.getItem(key), fresh, practiceSignature(fresh));
  assert.deepEqual(restored, { questions, answers: {1:'B'}, flags: {0:true}, currentIndex: 1 });
  assert.deepEqual(buildDeckSubmissionAnswers(restored.questions, restored.answers), [
    {question_idx: 1, selected_label:'B'}, {question_idx: 0, selected_label:null},
  ]);
});

test('edited or removed questions and changed answers invalidate the old draft', () => {
  const { storage, key, source } = draftFixture();
  for (const changed of [[source[0]], [{...source[0], content:'Khác'}, source[1]],
    [{...source[0], options:[{label:'A',content:'Khác'}]},source[1]]]) {
    assert.equal(restorePracticeDraft(storage.getItem(key), changed, practiceSignature(changed)), null);
  }
});

test('a different account, deck or mistake selection gets a separate draft', () => {
  const { storage, key } = draftFixture();
  assert.equal(storage.getItem(practiceDraftKey(8, 11)), undefined);
  assert.equal(storage.getItem(practiceDraftKey(7, 12)), undefined);
  assert.notEqual(practiceDraftKey(7, null, [10]), key);
  assert.equal(practiceDraftKey(7, null, [11,10]), practiceDraftKey(7, null, [10,11]));
  assert.notEqual(practiceDraftKey(7, null, [11]), practiceDraftKey(7, null, [10]));
});

test('finishing or restarting clears only this room', () => {
  const { storage, key } = draftFixture();
  const other = practiceDraftKey(7, 12);
  storage.setItem(other, 'other');
  clearPracticeDraft(storage, key);
  assert.equal(storage.getItem(key), undefined);
  assert.equal(storage.getItem(other), 'other');
});

test('mistake questions keep server identity when the notebook order changes', () => {
  const raw = practiceSource.map((q,i) => ({...q,question_id:40+i}));
  const normalized = normalizePracticeQuestions(raw, { mode:'mistakes' });
  assert.deepEqual(normalized.map(q => q.question_idx), [40,41]);
  assert.equal(practiceSignature(normalized), practiceSignature(normalizePracticeQuestions(raw.toReversed(), {mode:'mistakes'})));
});

test('a rejected deck submission keeps the draft until a successful retry', async () => {
  const { storage, key } = draftFixture();
  const clear = () => clearPracticeDraft(storage, key);
  const before = storage.getItem(key);
  await assert.rejects(finishPracticeSession(() => Promise.reject(new Error('offline')), clear));
  assert.equal(storage.getItem(key), before);
  assert.equal(await finishPracticeSession(() => Promise.resolve(8), clear), 8);
  assert.equal(storage.getItem(key), undefined);
});
