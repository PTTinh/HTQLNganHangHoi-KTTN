export const difficultyLabels = {
  remember: 'Nhận biết', understand: 'Thông hiểu', apply: 'Vận dụng', high_apply: 'Vận dụng cao',
};

export async function checkExamStructure(api, { type, ids, invalidPositions, rows, categories, subjectId }) {
  const errors = {};
  if (type === 'fixed') {
    if (!ids.length) errors.questions = ['Chọn ít nhất một câu hỏi để tạo đề.'];
    else if (invalidPositions.length) errors.questions = [`Thay câu số ${invalidPositions.join(', ')} bằng câu thuộc môn đã chọn.`];
    return { errors };
  }
  if (!rows.length) errors.matrices = ['Thêm ít nhất một dòng ma trận.'];
  rows.forEach((row, i) => {
    const key = `matrices.${i}.`;
    if (!categories.some(c => c.value === row.category_id)) errors[key + 'category_id'] = ['Chọn chuyên đề thuộc môn của đề.'];
    if (!Object.hasOwn(difficultyLabels, row.difficulty)) errors[key + 'difficulty'] = ['Chọn mức độ Bloom.'];
    if (!Number.isInteger(row.question_count) || row.question_count < 1) errors[key + 'question_count'] = ['Số câu phải là số nguyên dương.'];
    if (!Number.isFinite(Number(row.score_per_question)) || Number(row.score_per_question) < 0.01) {
      errors[key + 'score_per_question'] = ['Điểm mỗi câu phải từ 0,01 trở lên.'];
    }
  });
  if (Object.keys(errors).length) return { errors };
  try {
    const { data } = await api.post('/teacher/exams/matrix/check', { subject_id: subjectId, matrices: rows });
    if (data.is_valid !== true) {
      (data.rows || []).forEach((row, i) => {
        if (!row.is_ok) errors[`matrices.${i}.question_count`] = [
          `Cần ${row.required_count} câu ${difficultyLabels[row.difficulty]}, kho hiện có ${row.available_count}.`,
        ];
      });
      if (!Object.keys(errors).length) errors.matrices = ['Kho chưa đáp ứng cấu hình ma trận này.'];
    }
    return { errors, result: data };
  } catch (err) {
    return { errors: err.response?.data?.errors || { matrices: ['Không thể kiểm tra kho câu hỏi. Vui lòng thử lại.'] } };
  }
}

export async function saveExam(api, { id, values, locked, validateStructure, onCreated, ids, rows }) {
  if (!locked && !await validateStructure()) return false;
  let examId = id;
  if (!examId) {
    const { data } = await api.post('/teacher/exams', values);
    examId = data.exam.id;
    onCreated(examId);
  } else {
    const fields = ['title', 'description', 'end_time', 'review_mode', 'grading_method'];
    const payload = locked ? Object.fromEntries(fields.map(key => [key, values[key]])) : values;
    await api.put(`/teacher/exams/${examId}`, payload);
  }
  if (locked) return true;
  if (values.exam_type === 'fixed') {
    const score = values.total_score_scale / ids.length;
    const questions = ids.map((question_id, i) => ({ question_id, score, order_index: i + 1 }));
    await api.put(`/teacher/exams/${examId}/questions`, { questions });
  } else {
    await api.put(`/teacher/exams/${examId}/matrix`, { matrices: rows });
  }
  return true;
}
