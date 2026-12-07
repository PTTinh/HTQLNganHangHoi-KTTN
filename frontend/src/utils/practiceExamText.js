import { serializeQuestionsWithRanges } from './examTextParser.js';
import { createEmptyPracticeQuestion } from './practiceDeckUtils.js';

const QUESTION = /^[ \t]*(?:Câu|Cau|Question)[ \t]*(\d+)[ \t]*:[ \t]*(.*)$/iu;
const OPTION = /^[ \t]*(\*?)(?:([A-Z])|\[("(?:[^"\\]|\\.)*")\])[.)](?:[ \t]+(.*)|$)/u;
const EXPLANATION = /^[ \t]*Lời giải:[ \t]*(.*)$/iu;
const MALFORMED_HEADING = /^[ \t]*(?:Câu|Cau|Question)[ \t]*\d+(?:[ \t]*[.)-]|[ \t]*$)/iu;
const CUSTOM_OPTION_PREFIX = /^[ \t]*\*?\["/;

function needsEscape(line) {
  return line.startsWith('\\') || QUESTION.test(line) || OPTION.test(line) || EXPLANATION.test(line)
    || MALFORMED_HEADING.test(line) || CUSTOM_OPTION_PREFIX.test(line);
}

export function serializePracticeExam(questions) {
  return serializeQuestionsWithRanges(questions, {
    renumber: true,
    formatLabel: (label) => /^[A-Z]$/.test(label) ? label : '[' + JSON.stringify(label) + ']',
    formatContent: (content) => content.replace(/\r\n?/g, '\n').split('\n')
      .map((line, index) => index > 0 && needsEscape(line) ? '\\' + line : line)
      .join('\n'),
  });
}

export function parsePracticeExam(rawText, previousQuestions) {
  const text = rawText.replace(/\r\n?/g, '\n');
  const lines = text.split('\n');
  const questions = [];
  const ranges = [];
  let offset = 0;
  let question;
  let range;
  let field;
  let error = '';

  function finishQuestion(endOffset, endLine) {
    if (!question) return;
    range.endOffset = endOffset;
    range.endLine = endLine;
    question.content = question.content.trim();
    question.explanation = question.explanation.trim();
    question.options.forEach((option) => { option.content = option.content.trim(); });
  }

  for (const [lineIndex, line] of lines.entries()) {
    const lineStart = offset;
    offset += line.length + 1;
    const heading = QUESTION.exec(line);
    if (heading) {
      finishQuestion(lineStart - 1, lineIndex - 1);
      question = {
        question_number: Number(heading[1]),
        content: heading[2],
        options: [],
        explanation: '',
      };
      range = {
        questionIndex: questions.length,
        questionNumber: question.question_number,
        startOffset: lineStart,
        startLine: lineIndex,
      };
      questions.push(question);
      ranges.push(range);
      field = 'question';
      continue;
    }

    if (!question) {
      if (line.trim()) {
        error = 'Dòng ' + (lineIndex + 1) + ' cần nằm trong câu hỏi bắt đầu bằng “Câu 1:”.';
        break;
      }
      continue;
    }

    const option = OPTION.exec(line);
    const explanation = EXPLANATION.exec(line);
    if (option && field !== 'explanation') {
      let label = option[2];
      if (label === undefined) {
        try {
          label = JSON.parse(option[3]);
        } catch {
          error = 'Nhãn phương án không hợp lệ ở dòng ' + (lineIndex + 1) + '.';
          break;
        }
      }
      question.options.push({
        label: label.trim().toUpperCase(),
        content: option[4] || '',
        is_correct: Boolean(option[1]),
      });
      field = 'option';
    } else if (explanation && field !== 'explanation') {
      question.explanation = explanation[1];
      field = 'explanation';
    } else if (MALFORMED_HEADING.test(line)
        || (field !== 'explanation' && CUSTOM_OPTION_PREFIX.test(line))) {
      error = 'Cú pháp không hợp lệ ở dòng ' + (lineIndex + 1) + '.';
      break;
    } else {
      const content = line.startsWith('\\') && needsEscape(line.slice(1)) ? line.slice(1) : line;
      if (field === 'option') question.options.at(-1).content += '\n' + content;
      else if (field === 'explanation') question.explanation += '\n' + content;
      else question.content += '\n' + content;
    }
  }

  if (error) return { text, error };
  finishQuestion(text.length, lines.length - 1);

  const previousByContent = new Map();
  if (questions.length !== previousQuestions.length) {
    previousQuestions.forEach((previous) => {
      const matches = previousByContent.get(previous.content) || [];
      matches.push(previous);
      previousByContent.set(previous.content, matches);
    });
  }
  questions.forEach((parsed, index) => {
    const previous = questions.length === previousQuestions.length
      ? previousQuestions[index]
      : previousByContent.get(parsed.content)?.shift();
    parsed.temp_id = previous?.temp_id || createEmptyPracticeQuestion(index).temp_id;
    parsed.source_page = previous?.source_page ?? null;
  });
  return { text, ranges, questions, error: '' };
}
