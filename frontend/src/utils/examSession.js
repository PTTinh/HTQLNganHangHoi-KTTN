export const draftKeyFor = (userId, attemptId) => `exam_draft_v2_${userId}_${attemptId}`;

export function getWriteSessionId(storage, userId) {
  const key = `exam_device_v1_${userId}`;
  let id = storage.getItem(key);
  if (!id) {
    id = crypto.randomUUID();
    storage.setItem(key, id);
  }
  return id;
}

// A response acknowledges the values sent, not edits made while it was in flight.
export function acknowledgeAnswers(pending, versions, sent) {
  const next = { ...pending };
  for (const item of sent) {
    const version = versions?.[item.question_id];
    const change = next[item.question_id];
    if (typeof version !== 'number' || !change) continue;
    if (change.selected_option_id === item.selected_option_id && change.is_flagged === item.is_flagged) {
      delete next[item.question_id];
    } else {
      next[item.question_id] = { ...change, base_version: version };
    }
  }
  return next;
}

export function buildAttemptDraft(paper, pending, review) {
  const order = {};
  for (const question of paper.questions) {
    if (pending[question.question_id] || review[question.question_id]) {
      order[question.question_id] = question.question_order;
    }
  }
  return { attempt_id: paper.attempt_id, pending, review, order, updated_at: Date.now() };
}
