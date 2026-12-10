import { parseTextToQuestions, serializeQuestionsWithRanges } from './examTextParser.js';

export function patchReviewedQuestion(text, questions, index, field, value, categoryId) {
  const parsed = parseTextToQuestions(text, questions, categoryId);
  const range = parsed.ranges[index];
  if (!range || !questions[index]) return null;
  const next = questions.map((question, i) => i === index ? { ...question, [field]: value } : question);
  const replacement = serializeQuestionsWithRanges([next[index]]).text;
  const suffix = text.slice(range.endOffset);
  const updated = text.slice(0, range.startOffset) + replacement + (suffix ? '\n\n' : '') + suffix;
  const result = parseTextToQuestions(updated, next, categoryId);
  // An AI paragraph resembling exam syntax must never silently add/remove questions or options.
  const target = result.questions[index];
  if (result.questions.length !== questions.length || !target || target.options.length !== next[index].options.length
    || target.content.trim() !== next[index].content.trim()
    || (target.explanation ?? '').trim() !== (next[index].explanation ?? '').trim()
    || target.options.some((option, i) => option.content.trim() !== next[index].options[i].content.trim()
      || option.label !== next[index].options[i].label || option.is_correct !== next[index].options[i].is_correct)) return null;
  return { text: updated, questions: result.questions, ranges: result.ranges };
}
