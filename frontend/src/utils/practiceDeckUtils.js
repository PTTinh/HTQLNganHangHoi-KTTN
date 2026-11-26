export const OPTION_LABELS = ['A', 'B', 'C', 'D', 'E', 'F'];

export function normalizeDraftQuestions(rawQuestions = []) {
  return (rawQuestions || []).map((q, index) => ({
    temp_id: q.temp_id || `prac_q_${index + 1}_${Date.now()}`,
    question_number: q.question_number ?? index + 1,
    source_page: q.source_page ?? null,
    content: q.content || '',
    explanation: q.explanation || '',
    options: (q.options || []).map((opt, optIdx) => ({
      label: String(opt.label || OPTION_LABELS[optIdx] || String.fromCharCode(65 + optIdx))
        .trim()
        .toUpperCase(),
      content: opt.content || '',
      is_correct: Boolean(opt.is_correct),
    })),
  }));
}

export function validatePracticeQuestion(question) {
  const errors = [];
  const warnings = [];
  const options = question?.options || [];

  if (!String(question?.content || '').trim()) {
    errors.push('Nội dung câu hỏi bị trống.');
  }

  if (options.length < 2) {
    errors.push('Cần ít nhất 2 phương án trả lời.');
  }

  const labelCounts = {};
  options.forEach((opt, idx) => {
    const label = String(opt?.label || '').trim().toUpperCase();
    if (!label) {
      errors.push(`Phương án thứ ${idx + 1} chưa có nhãn.`);
    } else {
      labelCounts[label] = (labelCounts[label] || 0) + 1;
    }

    if (!String(opt?.content || '').trim()) {
      errors.push(`Nội dung phương án ${label || idx + 1} bị trống.`);
    }
  });

  Object.entries(labelCounts).forEach(([label, count]) => {
    if (count > 1) {
      errors.push(`Nhãn phương án ${label} bị trùng (${count} lần).`);
    }
  });

  const correctOptions = options.filter((opt) => Boolean(opt?.is_correct));
  if (correctOptions.length === 0) {
    errors.push('Chưa chọn đáp án đúng.');
  } else if (correctOptions.length > 1) {
    errors.push(
      `Chỉ được chọn 1 đáp án đúng (đang chọn: ${correctOptions.map((o) => o.label).join(', ')}).`,
    );
  }

  if (options.length >= 2 && options.length < 4) {
    warnings.push(`Câu hỏi hiện có ${options.length} phương án.`);
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    correctLabel: correctOptions.length === 1 ? correctOptions[0].label : null,
  };
}

export function selectCorrectOption(questions, questionIndex, optionIndex) {
  return questions.map((q, qIdx) => {
    if (qIdx !== questionIndex) return q;
    return {
      ...q,
      options: (q.options || []).map((opt, oIdx) => ({
        ...opt,
        is_correct: oIdx === optionIndex,
      })),
    };
  });
}

export function createEmptyPracticeQuestion(index) {
  return {
    temp_id: `prac_new_${index + 1}_${Date.now()}`,
    question_number: index + 1,
    source_page: null,
    content: '',
    explanation: '',
    options: ['A', 'B', 'C', 'D'].map((label) => ({
      label,
      content: '',
      is_correct: false,
    })),
  };
}

export function getNextOptionLabel(options = []) {
  const existing = new Set(
    options.map((opt) => String(opt?.label || '').trim().toUpperCase()),
  );
  const candidate = OPTION_LABELS.find((label) => !existing.has(label));
  if (candidate) return candidate;
  return String.fromCharCode(65 + Math.min(options.length, 25));
}

export function parseQuickAnswerKeys(rawInput, questions = []) {
  const trimmed = String(rawInput || '').trim();
  if (!trimmed) {
    return { assignments: [], errors: [], mode: 'empty' };
  }

  const assignmentMap = new Map();
  const errors = [];

  if (/\d/.test(trimmed)) {
    const pairRegex =
      /(?:(?:câu|cau|question)\s*)?(\d+)\s*[.:=\-)\t ]*\s*([A-Fa-f])(?![A-Za-z])/giu;
    let match;
    while ((match = pairRegex.exec(trimmed)) !== null) {
      const qNumber = Number.parseInt(match[1], 10);
      const qIdx = qNumber - 1;
      const label = match[2].toUpperCase();

      if (qIdx < 0 || qIdx >= questions.length) {
        errors.push(`Không có Câu ${qNumber} trong bộ đề.`);
        continue;
      }

      const hasOption = (questions[qIdx].options || []).some(
        (opt) => String(opt.label || '').trim().toUpperCase() === label,
      );
      if (!hasOption) {
        errors.push(`Câu ${qNumber} không có phương án ${label}.`);
        continue;
      }

      assignmentMap.set(qIdx, label);
    }

    if (assignmentMap.size === 0 && errors.length === 0) {
      errors.push('Không nhận diện được cặp câu - đáp án (ví dụ: 1A 2B 3C hoặc 1. A, 2. B).');
    }

    return {
      assignments: Array.from(assignmentMap.entries()).map(([questionIndex, label]) => ({
        questionIndex,
        label,
      })),
      errors,
      mode: 'numbered',
    };
  }

  const compact = trimmed.replace(/[\s,;.\-/|•]+/g, '').toUpperCase();
  if (!/^[A-F]+$/.test(compact)) {
    return {
      assignments: [],
      errors: ['Định dạng chưa hợp lệ. Hãy nhập dạng "1A 2B 3C" hoặc chuỗi chữ cái "A B C D".'],
      mode: 'invalid',
    };
  }

  if (compact.length > questions.length) {
    errors.push(
      `Bạn nhập ${compact.length} đáp án nhưng bộ đề chỉ có ${questions.length} câu (các đáp án dư sẽ bị bỏ qua).`,
    );
  }

  const limit = Math.min(compact.length, questions.length);
  for (let i = 0; i < limit; i += 1) {
    const label = compact[i];
    const hasOption = (questions[i].options || []).some(
      (opt) => String(opt.label || '').trim().toUpperCase() === label,
    );
    if (!hasOption) {
      errors.push(`Câu ${i + 1} không có phương án ${label}.`);
      continue;
    }
    assignmentMap.set(i, label);
  }

  return {
    assignments: Array.from(assignmentMap.entries()).map(([questionIndex, label]) => ({
      questionIndex,
      label,
    })),
    errors,
    mode: 'sequence',
  };
}

export function applyQuickAnswerKeys(questions, assignments = []) {
  const byIndex = new Map(assignments.map((item) => [item.questionIndex, item.label]));
  return questions.map((q, qIdx) => {
    const targetLabel = byIndex.get(qIdx);
    if (!targetLabel) return q;
    return {
      ...q,
      options: (q.options || []).map((opt) => ({
        ...opt,
        is_correct: String(opt.label || '').trim().toUpperCase() === targetLabel,
      })),
    };
  });
}
