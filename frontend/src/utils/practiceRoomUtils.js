export const VIEW_MODE_STORAGE_KEY = 'practice_room_view_mode';

/**
 * Normalize raw questions from deck or mistake-notebook endpoints into a uniform shape.
 */
export function normalizePracticeQuestions(rawQuestions = [], { mode = 'deck' } = {}) {
  const list = Array.isArray(rawQuestions) ? rawQuestions : [];

  return list.map((q, idx) => {
    const hasDeckIndex =
      mode === 'deck' && q?.question_idx !== undefined && q?.question_idx !== null;
    const sourceId = mode === 'mistakes' ? q?.question_id : hasDeckIndex ? q.question_idx : null;
    const questionIdx = sourceId == null ? idx : Number(sourceId);
    const rawOptions = Array.isArray(q?.options) ? q.options : [];

    return {
      question_idx: Number.isNaN(questionIdx) ? idx : questionIdx,
      content: q?.content || '',
      explanation: q?.explanation || '',
      subject: q?.subject || null,
      options: rawOptions.map((opt, optIdx) => {
        const trimmedLabel = String(opt?.label ?? '').trim().toUpperCase();
        const label = trimmedLabel || String.fromCharCode(65 + optIdx);

        return {
          id: opt?.id ?? `${idx}_${label}_${optIdx}`,
          label,
          content: opt?.content || '',
          is_correct: Boolean(opt?.is_correct),
        };
      }),
    };
  });
}

/**
 * Return a new Fisher-Yates shuffled copy of an array without mutating the input.
 */
export function shuffleArray(items = [], rng = Math.random) {
  const copy = Array.isArray(items) ? [...items] : [];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Shuffle both question order and option order while preserving original identifiers and labels.
 */
export function shufflePracticeQuestions(questions = [], rng = Math.random) {
  return shuffleArray(questions, rng).map((q) => ({
    ...q,
    options: shuffleArray(q?.options || [], rng),
  }));
}

/**
 * Build the full submission array expected by POST /student/practice/decks/{id}/submit.
 * Always emits an entry per question so submitting 0 selected answers does not send [].
 */
export function buildDeckSubmissionAnswers(questions = [], answers = {}) {
  const list = Array.isArray(questions) ? questions : [];
  return list.map((q) => ({
    question_idx: q.question_idx,
    selected_label: answers?.[q.question_idx] ?? null,
  }));
}

/**
 * Evaluate mistake-notebook practice locally using the same payload shape as submitDeck.
 */
export function evaluateMistakesPractice(questions = [], answers = {}) {
  const list = Array.isArray(questions) ? questions : [];
  const evaluated = list.map((q) => {
    const selectedLabel = answers?.[q.question_idx] ?? null;
    const correctOption = (q.options || []).find((opt) => Boolean(opt.is_correct));
    const correctLabel = correctOption?.label ?? null;
    const isCorrect = Boolean(
      selectedLabel !== null && correctLabel !== null && selectedLabel === correctLabel,
    );

    return {
      question_idx: q.question_idx,
      content: q.content,
      options: q.options,
      explanation: q.explanation || '',
      selected_label: selectedLabel,
      correct_label: correctLabel,
      is_correct: isCorrect,
    };
  });

  const correctCount = evaluated.filter((item) => item.is_correct).length;
  const totalQuestions = list.length;
  const score =
    totalQuestions > 0 ? Number(((correctCount / totalQuestions) * 10).toFixed(2)) : 0;

  return {
    score,
    scale: 10.0,
    correct_count: correctCount,
    total_questions: totalQuestions,
    evaluated,
  };
}

/**
 * Filter questions by post-submit outcome while preserving original 0-based index for numbering.
 */
export function filterPracticeEntries(questions = [], evaluationMap = {}, filterMode = 'all') {
  const list = Array.isArray(questions) ? questions : [];
  const entries = list.map((question, originalIndex) => ({
    question,
    originalIndex,
    evalItem: evaluationMap?.[question.question_idx] ?? null,
  }));

  if (filterMode === 'correct') {
    return entries.filter((entry) => Boolean(entry.evalItem?.is_correct));
  }
  if (filterMode === 'wrong') {
    return entries.filter((entry) => Boolean(entry.evalItem && !entry.evalItem.is_correct));
  }
  return entries;
}

/**
 * Resolve keyboard shortcuts (1-6 by display order, A-F by option label then display index fallback).
 */
export function findOptionByShortcutKey(options = [], rawKey = '') {
  const list = Array.isArray(options) ? options : [];
  const key = String(rawKey || '').toLowerCase();

  if (/^[1-6]$/.test(key)) {
    return list[Number(key) - 1] ?? null;
  }

  if (/^[a-f]$/.test(key)) {
    const targetLabel = key.toUpperCase();
    const byLabel = list.find(
      (opt) => String(opt?.label || '').trim().toUpperCase() === targetLabel,
    );
    if (byLabel) return byLabel;

    const fallbackIndex = ['a', 'b', 'c', 'd', 'e', 'f'].indexOf(key);
    return list[fallbackIndex] ?? null;
  }

  return null;
}

export function practiceDraftKey(userId, deckId, mistakeIds = []) {
  const source = deckId ? ['deck', deckId] : ['mistakes', [...mistakeIds].sort()];
  return 'practice:v1:' + JSON.stringify([userId, ...source]);
}

// Compare source content independently of either shuffled display order.
export function practiceSignature(questions) {
  return JSON.stringify(questions.map(q => [
    q.question_idx, q.content, q.explanation,
    q.options.map(o => [o.label, o.content, o.is_correct]).sort(([a], [b]) => a.localeCompare(b)),
  ]).sort(([a], [b]) => a - b));
}

export function savePracticeDraft(storage, key, signature, questions, answers, flags, currentIndex) {
  storage.setItem(key, JSON.stringify({
    signature, order: questions.map(q => [q.question_idx, q.options.map(o => o.label)]),
    answers, flags, currentIndex,
  }));
}

export function restorePracticeDraft(raw, questions, signature) {
  try {
    const draft = JSON.parse(raw);
    if (draft?.signature !== signature || draft.order.length !== questions.length) return null;
    const byId = new Map(questions.map(q => [q.question_idx, q]));
    const ordered = draft.order.map(([id, labels]) => {
      const q = byId.get(id);
      byId.delete(id);
      const options = new Map(q.options.map(o => [o.label, o]));
      if (labels.length !== q.options.length || new Set(labels).size !== labels.length) throw new Error();
      return { ...q, options: labels.map(label => {
        if (!options.has(label)) throw new Error();
        return options.get(label);
      }) };
    });
    if (!Number.isInteger(draft.currentIndex) || !ordered[draft.currentIndex]) return null;
    const answers = {};
    const flags = {};
    for (const q of ordered) {
      const label = draft.answers?.[q.question_idx];
      if (label != null && !q.options.some(o => o.label === label)) return null;
      if (label != null) answers[q.question_idx] = label;
      if (draft.flags?.[q.question_idx] === true) flags[q.question_idx] = true;
    }
    return { questions: ordered, answers, flags, currentIndex: draft.currentIndex };
  } catch {
    return null;
  }
}

export function clearPracticeDraft(storage, key) {
  storage.removeItem(key);
}

// A rejected submission leaves the draft available for a subsequent attempt.
export async function finishPracticeSession(submit, clearDraft) {
  const result = await submit();
  clearDraft();
  return result;
}
