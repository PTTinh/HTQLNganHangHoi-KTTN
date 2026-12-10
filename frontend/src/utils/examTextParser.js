const HEADING_PATTERNS = [
  {
    name: 'vietnamese',
    regex: /^(?:Câu|Cau)\s*(\d+)\s*(?:[.:)\-–—]\s*|$)([\s\S]*)$/i,
    requiresOptions: false,
  },
  {
    name: 'english',
    regex: /^Question\s*(\d+)\s*(?:[.:)\-–—]\s*|$)([\s\S]*)$/i,
    requiresOptions: false,
  },
  {
    name: 'numbered',
    regex: /^(\d+)\s*[.)]\s*([^\d][\s\S]*|)$/,
    requiresOptions: true,
  },
];

const ANSWER_SECTION_REGEX =
  /^[ \t]*(?:-{2,}\s*HẾT\s*-{2,}|(?:Bảng\s*)?Đáp\s*án(?:\s*(?:chi\s*tiết|trắc\s*nghiệm))?\s*:?|Answer\s*key\s*:?)[ \t]*$/im;

const EXPLANATION_REGEX =
  /(?:^|\n)[ \t]*(?:Lời\s*giải|Giải\s*thích|Hướng\s*dẫn\s*giải)(?:[ \t]*[:.]|(?=[ \t]*(?:\n|$)))[ \t]*([\s\S]*)$/i;

const INLINE_KEY_REGEX =
  /\[?[ \t]*(?:Đáp\s*án|ĐA|Answer)[ \t]*[:-][ \t]*([A-Z?]+(?:[ \t]*[,/][ \t]*[A-Z?]+)*)[ \t]*\]?/giu;

const OPTION_REGEX = /(?<!\S)(?<marker>(?:\[\[CORRECT\]\]|\*(?!\*))*)(?<label>[A-D])[.)][ \t]*/gu;

const EXPECTED_LABELS = ['A', 'B', 'C', 'D'];

/**
 * Normalize line endings and non-breaking spaces while keeping 1:1 character lengths.
 */
export function normalizeEditorText(rawText = '') {
  return String(rawText)
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[\u00a0\u202f]/g, ' ');
}

function cleanText(text) {
  return String(text || '').replace(/\[\[CORRECT\]\]/g, '').trim();
}

function getHtmlTagRanges(text) {
  const ranges = [];
  const tagRegex = /<[^>]+>/g;
  let match;
  while ((match = tagRegex.exec(text)) !== null) {
    ranges.push({ start: match.index, end: match.index + match[0].length });
  }
  return ranges;
}

function isInsideRanges(offset, ranges) {
  return ranges.some((r) => offset >= r.start && offset < r.end);
}

function matchHeading(trimmedLine) {
  for (const def of HEADING_PATTERNS) {
    const match = def.regex.exec(trimmedLine);
    if (match) {
      const content = match[2] ?? '';
      const contentOffset = trimmedLine.length - content.length;
      return {
        number: Number.parseInt(match[1], 10),
        contentOffset,
        requiresOptions: def.requiresOptions,
      };
    }
  }
  return null;
}

function findOptionMatches(text) {
  const tagRanges = getHtmlTagRanges(text);
  const matches = [];
  OPTION_REGEX.lastIndex = 0;
  let match;
  while ((match = OPTION_REGEX.exec(text)) !== null) {
    if (isInsideRanges(match.index, tagRanges)) {
      continue;
    }
    matches.push({
      index: match.index,
      fullLength: match[0].length,
      marker: match.groups?.marker || '',
      label: match.groups?.label || '',
    });
  }
  return matches;
}

function stripLeadingLineImages(lineText) {
  const trimmedLeft = lineText.replace(/^[ \t]+/, '');
  const leadingMatch = /^((?:<img\b[^>]*>[ \t]*)+)([\s\S]*)$/i.exec(trimmedLeft);
  if (leadingMatch) {
    const candidate = leadingMatch[2].replace(/^[ \t]+/, '');
    return {
      candidate,
      leadingChars: lineText.length - candidate.length,
      leadingImages: leadingMatch[1].trim(),
    };
  }
  return {
    candidate: trimmedLeft,
    leadingChars: lineText.length - trimmedLeft.length,
    leadingImages: '',
  };
}

function isStandaloneImageLine(trimmedLine) {
  return /^(?:[ \t]*<img\b[^>]*>[ \t]*)+$/i.test(trimmedLine);
}

function isSharedContextIntroLine(trimmedLine) {
  return /^(?:(?:Dùng|Sử\s*dụng)\s+(?:ngữ\s*liệu|thông\s*tin|dữ\s*liệu|đoạn\s*văn|bảng|đồ\s*thị|hình)|(?:Đọc|Quan\s*sát|Dựa\s*vào)\s+(?:đoạn\s*văn|ngữ\s*liệu|bài\s*đọc|hình|bảng|đồ\s*thị|sơ\s*đồ)|(?:Ngữ\s*liệu|Đoạn\s*trích)\s*(?:\d*\s*)?[:.]|Read\s+the\s+following\b)|\btrả\s*lời\s+(?:các\s+)?câu(?:\s*hỏi)?\s*\d+/iu.test(
    trimmedLine,
  );
}

function detachTrailingNextQuestionPrefix(rawBlock) {
  const hasExplanation =
    /(?:^|\n)[ \t]*(?:Lời\s*giải|Giải\s*thích|Hướng\s*dẫn\s*giải)[ \t]*[:.]?/i.test(rawBlock);
  const optMatches = findOptionMatches(rawBlock);
  if (optMatches.length === 0) {
    return { trimmedBlock: rawBlock, detachedPrefix: '', detachStartInBlock: rawBlock.length };
  }

  const lastOpt = optMatches[optMatches.length - 1];
  const lastOptContentStart = lastOpt.index + lastOpt.fullLength;
  const newlinePos = rawBlock.indexOf('\n', lastOptContentStart);
  if (newlinePos === -1) {
    return { trimmedBlock: rawBlock, detachedPrefix: '', detachStartInBlock: rawBlock.length };
  }

  const firstLineContent = cleanText(rawBlock.slice(lastOptContentStart, newlinePos));
  const tailOffset = newlinePos + 1;
  const tail = rawBlock.slice(tailOffset);
  const tailLines = tail.split('\n');
  const tailLineOffsets = [];
  let cursor = 0;
  for (let i = 0; i < tailLines.length; i += 1) {
    tailLineOffsets.push(cursor);
    cursor += tailLines[i].length + 1;
  }

  let detachLineIndex = null;
  let sawContextIntro = false;

  for (let i = tailLines.length - 1; i >= 0; i -= 1) {
    const trimmed = tailLines[i].trim();
    if (!trimmed) continue;

    if (isSharedContextIntroLine(trimmed)) {
      detachLineIndex = i;
      sawContextIntro = true;
      continue;
    }

    if (isStandaloneImageLine(trimmed)) {
      detachLineIndex = i;
      continue;
    }

    break;
  }

  if (
    detachLineIndex === null ||
    (hasExplanation && !sawContextIntro) ||
    (!sawContextIntro && firstLineContent === '')
  ) {
    return { trimmedBlock: rawBlock, detachedPrefix: '', detachStartInBlock: rawBlock.length };
  }

  const detachStart = tailOffset + tailLineOffsets[detachLineIndex];
  return {
    trimmedBlock: rawBlock.slice(0, detachStart),
    detachedPrefix: rawBlock.slice(detachStart).trim(),
    detachStartInBlock: detachStart,
  };
}

function hasFollowingOptions(lines, startIndex, headingCandidate = null) {
  const firstTrimmed = headingCandidate ?? lines[startIndex].text.replace(/^[ \t]+/, '');
  const heading = matchHeading(firstTrimmed);
  if (!heading) return false;

  let following = firstTrimmed.slice(heading.contentOffset);
  for (let i = startIndex + 1; i < lines.length; i += 1) {
    const { candidate } = stripLeadingLineImages(lines[i].text);
    const trimmed = lines[i].text.trim();
    if (
      matchHeading(candidate) !== null ||
      /^(?:Lời\s*giải|Giải\s*thích|Hướng\s*dẫn\s*giải)/i.test(trimmed)
    ) {
      break;
    }
    following += `\n${trimmed}`;
  }

  const labels = findOptionMatches(following).map((m) => m.label);
  return labels.includes('A') && labels.includes('B');
}

function extractAnswerKeySection(text) {
  const match = ANSWER_SECTION_REGEX.exec(text);
  if (!match) {
    return { body: text, answerKeys: {}, answerSectionStart: null };
  }

  const sectionIndex = match.index;
  const keyText = text.slice(sectionIndex + match[0].length);
  const answerKeys = {};
  const pairRegex = /(?:^|[;\s]+)(\d+)[ \t]*[.:-=)]?[ \t]*([^\s;\d]*)/gu;
  let pair;
  while ((pair = pairRegex.exec(keyText)) !== null) {
    const num = Number.parseInt(pair[1], 10);
    const value = (pair[2] || '?').toUpperCase();
    if (!answerKeys[num]) answerKeys[num] = [];
    answerKeys[num].push(value);
  }

  return {
    body: text.slice(0, sectionIndex),
    answerKeys,
    answerSectionStart: sectionIndex,
  };
}

function buildLinesWithOffsets(text) {
  const rawLines = text.split('\n');
  const lines = [];
  let offset = 0;
  for (let i = 0; i < rawLines.length; i += 1) {
    lines.push({ text: rawLines[i], offset, lineIndex: i });
    offset += rawLines[i].length + 1;
  }
  return lines;
}

function offsetToLine(lines, offset) {
  let low = 0;
  let high = lines.length - 1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    const lineStart = lines[mid].offset;
    const nextStart = mid + 1 < lines.length ? lines[mid + 1].offset : Infinity;
    if (offset >= lineStart && offset < nextStart) {
      return mid;
    }
    if (offset < lineStart) {
      high = mid - 1;
    } else {
      low = mid + 1;
    }
  }
  return Math.max(0, lines.length - 1);
}

function validateQuestion(q, extraAnswerErrors = []) {
  const errors = [...extraAnswerErrors];
  if (!q.content || !q.content.trim()) {
    errors.push('Nội dung câu hỏi bị trống.');
  }

  const labels = (q.options || []).map((o) => o.label);
  const missing = EXPECTED_LABELS.filter((label) => !labels.includes(label));
  if (missing.length > 0) {
    errors.push(`Thiếu phương án: ${missing.join(', ')}.`);
  }

  const labelCounts = {};
  labels.forEach((label) => {
    labelCounts[label] = (labelCounts[label] || 0) + 1;
  });
  Object.entries(labelCounts).forEach(([label, count]) => {
    if (count > 1) {
      errors.push(`Nhãn phương án ${label} bị trùng (${count} lần).`);
    }
  });

  (q.options || []).forEach((option) => {
    if (!option.content?.trim()) {
      errors.push(`Nội dung phương án ${option.label} bị trống.`);
    }
  });

  const correctOptions = (q.options || []).filter((o) => o.is_correct);
  if (extraAnswerErrors.length === 0) {
    if (correctOptions.length === 0) {
      errors.push('Chưa xác định được đáp án đúng.');
    } else if (correctOptions.length > 1) {
      errors.push(
        `Đáp án đúng xung đột hoặc có nhiều phương án được đánh dấu: ${correctOptions
          .map((o) => o.label)
          .join(', ')}.`,
      );
    }
  }

  return errors;
}

function buildMetadataFromPrev(prev, index, defaultCategoryId) {
  return {
    temp_id: prev.temp_id || `q_${index + 1}`,
    difficulty: prev.difficulty || 'remember',
    category_id: prev.category_id ?? defaultCategoryId,
    source_page: prev.source_page ?? null,
  };
}

function assignPreviousMetadata(parsedBlocks, prevQuestions, defaultCategoryId) {
  const assigned = new Array(parsedBlocks.length).fill(null);
  const usedPrevIndices = new Set();

  if (prevQuestions.length === parsedBlocks.length) {
    return parsedBlocks.map((_, index) =>
      buildMetadataFromPrev(prevQuestions[index], index, defaultCategoryId),
    );
  }

  // Pass 1: Match identical content across all blocks so inserted questions keep shifted metadata intact
  parsedBlocks.forEach((block, index) => {
    if (!block.content) return;
    const matchedIdx = prevQuestions.findIndex(
      (pq, pIdx) => !usedPrevIndices.has(pIdx) && (pq.content || '').trim() === block.content,
    );
    if (matchedIdx !== -1) {
      usedPrevIndices.add(matchedIdx);
      assigned[index] = buildMetadataFromPrev(prevQuestions[matchedIdx], index, defaultCategoryId);
    }
  });

  // Pass 2: Match remaining blocks by question number among unused items, else initialize defaults
  parsedBlocks.forEach((block, index) => {
    if (assigned[index]) return;
    const matchedIdx = prevQuestions.findIndex(
      (pq, pIdx) =>
        !usedPrevIndices.has(pIdx) &&
        pq.question_number != null &&
        pq.question_number === block.question_number,
    );
    if (matchedIdx !== -1) {
      usedPrevIndices.add(matchedIdx);
      assigned[index] = buildMetadataFromPrev(prevQuestions[matchedIdx], index, defaultCategoryId);
    } else {
      assigned[index] = {
        temp_id: `q_new_${index + 1}_${Date.now()}`,
        difficulty: 'remember',
        category_id: defaultCategoryId,
        source_page: null,
      };
    }
  });

  return assigned;
}

/**
 * Serialize a question array into standard editable exam text with line/offset ranges.
 */
export function serializeQuestionsWithRanges(questions = [], options = {}) {
  const {
    renumber = false,
    formatContent = (content) => content,
    formatLabel = (label) => label,
  } = options;
  const chunks = [];
  const ranges = [];
  let currentOffset = 0;
  let currentLine = 0;

  questions.forEach((q, index) => {
    if (index > 0) {
      chunks.push('\n\n');
      currentOffset += 2;
      currentLine += 2;
    }

    const num = renumber ? index + 1 : q.question_number ?? index + 1;
    const content = formatContent((q.content || '').trim());
    const lines = [`Câu ${num}: ${content}`.trimEnd()];

    (q.options || []).forEach((opt) => {
      const prefix = opt.is_correct ? '*' : '';
      const optContent = formatContent((opt.content || '').trim());
      lines.push(`${prefix}${formatLabel(opt.label)}. ${optContent}`.trimEnd());
    });

    if (q.explanation && q.explanation.trim()) {
      lines.push(`Lời giải: ${formatContent(q.explanation.trim())}`);
    }

    const blockText = lines.join('\n');
    const blockLinesCount = blockText.split('\n').length;
    const startOffset = currentOffset;
    const endOffset = currentOffset + blockText.length;
    const startLine = currentLine;
    const endLine = currentLine + blockLinesCount - 1;

    chunks.push(blockText);
    ranges.push({
      questionIndex: index,
      questionNumber: num,
      startOffset,
      endOffset,
      startLine,
      endLine,
    });

    currentOffset = endOffset;
    currentLine = endLine;
  });

  return {
    text: chunks.join(''),
    ranges,
  };
}

export function serializeQuestionsToText(questions = []) {
  return serializeQuestionsWithRanges(questions).text;
}

/**
 * Parse structured exam text from the editor into question objects and range metadata.
 */
export function parseTextToQuestions(rawText, prevQuestions = [], defaultCategoryId = null) {
  const text = normalizeEditorText(rawText);
  const allLines = buildLinesWithOffsets(text);
  const { body, answerKeys, answerSectionStart } = extractAnswerKeySection(text);
  const bodyLines = buildLinesWithOffsets(body);

  const headings = [];
  for (let i = 0; i < bodyLines.length; i += 1) {
    const lineText = bodyLines[i].text;
    const { candidate, leadingChars, leadingImages } = stripLeadingLineImages(lineText);
    const heading = matchHeading(candidate);

    if (!heading) continue;
    if (heading.requiresOptions && !hasFollowingOptions(bodyLines, i, candidate)) continue;

    if (heading.requiresOptions && headings.length > 0) {
      const prevHeading = headings[headings.length - 1];
      const prevBody = body.slice(prevHeading.contentStart, bodyLines[i].offset);
      const prevHasOptions = findOptionMatches(prevBody).length > 0;
      const prevHasExplanation =
        !prevHeading.requiresOptions &&
        /(?:Lời\s*giải|Giải\s*thích|Hướng\s*dẫn\s*giải)\s*[:.]?/i.test(prevBody);
      if (!prevHasOptions || prevHasExplanation) {
        continue;
      }
    }

    headings.push({
      start: bodyLines[i].offset,
      contentStart: bodyLines[i].offset + leadingChars + heading.contentOffset,
      number: heading.number,
      requiresOptions: heading.requiresOptions,
      leadingImages,
    });
  }

  if (headings.length === 0) {
    return {
      questions: [],
      meta: [],
      ranges: [],
      answerSectionStart,
      totalLines: allLines.length,
    };
  }

  const numberCounts = {};
  headings.forEach((h) => {
    numberCounts[h.number] = (numberCounts[h.number] || 0) + 1;
  });

  let carryPrefix = '';
  let carryStartOffset = null;

  const parsedBlocks = headings.map((heading, index) => {
    const blockStart = heading.contentStart;
    const rawBlockEnd = index + 1 < headings.length ? headings[index + 1].start : body.length;
    let rawBlock = body.slice(blockStart, rawBlockEnd);
    let blockEnd = rawBlockEnd;

    let nextCarryPrefix = '';
    let nextCarryStart = null;
    if (index + 1 < headings.length) {
      const detached = detachTrailingNextQuestionPrefix(rawBlock);
      rawBlock = detached.trimmedBlock;
      if (detached.detachedPrefix) {
        nextCarryPrefix = detached.detachedPrefix;
        nextCarryStart = blockStart + detached.detachStartInBlock;
        blockEnd = nextCarryStart;
      }
    }

    const activeCarryPrefix = carryPrefix;
    const effectiveStart = carryStartOffset ?? heading.start;
    carryPrefix = nextCarryPrefix;
    carryStartOffset = nextCarryStart;

    const inlineLabels = [];
    const inlineKeyRanges = [];
    INLINE_KEY_REGEX.lastIndex = 0;
    rawBlock = rawBlock.replace(INLINE_KEY_REGEX, (fullMatch, labelGroup, matchOffset) => {
      inlineKeyRanges.push({
        start: blockStart + matchOffset,
        end: blockStart + matchOffset + fullMatch.length,
      });
      labelGroup
        .split(/[,/]/)
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean)
        .forEach((lbl) => inlineLabels.push(lbl));
      return ' '.repeat(fullMatch.length);
    });

    let explanation = null;
    let questionAndOptionsRaw = rawBlock;
    const expMatch = EXPLANATION_REGEX.exec(rawBlock);
    if (expMatch) {
      explanation = cleanText(expMatch[1]);
      questionAndOptionsRaw = rawBlock.slice(0, expMatch.index);
    }

    const optionMatches = findOptionMatches(questionAndOptionsRaw);
    const contentEnd = optionMatches.length > 0 ? optionMatches[0].index : questionAndOptionsRaw.length;
    const stemContent = cleanText(questionAndOptionsRaw.slice(0, contentEnd));
    const content = [activeCarryPrefix, stemContent, heading.leadingImages]
      .filter((part) => Boolean(part && part.trim()))
      .join('\n');

    const options = [];
    const optionOffsets = [];
    const starCorrectLabels = [];

    optionMatches.forEach((match, optIdx) => {
      const optStart = match.index + match.fullLength;
      const optEnd =
        optIdx + 1 < optionMatches.length
          ? optionMatches[optIdx + 1].index
          : questionAndOptionsRaw.length;
      const rawOptionContent = questionAndOptionsRaw.slice(optStart, optEnd);

      const hasStar = match.marker.includes('*');
      const hasCorrectToken =
        match.marker.includes('[[CORRECT]]') || rawOptionContent.includes('[[CORRECT]]');
      if (hasStar || hasCorrectToken) {
        starCorrectLabels.push(match.label);
      }

      options.push({
        label: match.label,
        content: cleanText(rawOptionContent),
        is_correct: false,
      });

      optionOffsets.push({
        label: match.label,
        markerStart: blockStart + match.index,
        labelStart: blockStart + match.index + match.marker.length,
      });
    });

    const bottomKeyLabels = answerKeys[heading.number] || [];
    const combinedCorrectLabels = Array.from(
      new Set([...bottomKeyLabels, ...inlineLabels, ...starCorrectLabels]),
    );

    const answerKeyErrors = [];
    const isDuplicateNumber = numberCounts[heading.number] > 1;
    if (isDuplicateNumber && bottomKeyLabels.length > 0) {
      answerKeyErrors.push(
        `Số câu ${heading.number} bị trùng với bảng đáp án; cần xác nhận đáp án thủ công.`,
      );
    }

    if (combinedCorrectLabels.length === 0) {
      answerKeyErrors.push('Chưa xác định được đáp án đúng.');
    } else if (combinedCorrectLabels.length > 1) {
      answerKeyErrors.push(
        `Đáp án đúng xung đột hoặc có nhiều phương án được đánh dấu: ${combinedCorrectLabels.join(', ')}.`,
      );
    }

    const optionLabels = options.map((o) => o.label);
    combinedCorrectLabels
      .filter((lbl) => !optionLabels.includes(lbl))
      .forEach((lbl) => {
        answerKeyErrors.push(`Đáp án đúng ${lbl} không có trong danh sách phương án.`);
      });

    options.forEach((opt) => {
      opt.is_correct =
        answerKeyErrors.length === 0 && combinedCorrectLabels.includes(opt.label);
    });

    const startLine = offsetToLine(allLines, effectiveStart);
    const endLine = offsetToLine(allLines, Math.max(effectiveStart, blockEnd - 1));

    return {
      question_number: heading.number,
      is_duplicate_number: isDuplicateNumber,
      content,
      explanation: explanation || null,
      options,
      answer_key_errors: answerKeyErrors,
      startOffset: effectiveStart,
      endOffset: blockEnd,
      startLine,
      endLine,
      optionOffsets,
      inlineKeyRanges,
    };
  });

  const assignedMeta = assignPreviousMetadata(parsedBlocks, prevQuestions, defaultCategoryId);
  const questions = [];
  const meta = [];
  const ranges = [];

  parsedBlocks.forEach((block, index) => {
    const preserved = assignedMeta[index];

    const baseQuestion = {
      temp_id: preserved.temp_id,
      question_number: block.question_number,
      is_duplicate_number: block.is_duplicate_number,
      source_page: preserved.source_page,
      content: block.content,
      difficulty: preserved.difficulty,
      category_id: preserved.category_id,
      explanation: block.explanation,
      options: block.options,
      answer_key_errors: block.answer_key_errors,
    };

    const errors = validateQuestion(baseQuestion, block.answer_key_errors);
    questions.push({
      ...baseQuestion,
      has_error: errors.length > 0,
      errors,
    });

    meta.push({
      number: block.question_number,
      optionOffsets: block.optionOffsets,
      inlineKeyRanges: block.inlineKeyRanges,
      hasBottomKey: (answerKeys[block.question_number] || []).length > 0,
    });

    ranges.push({
      questionIndex: index,
      questionNumber: block.question_number,
      startOffset: block.startOffset,
      endOffset: block.endOffset,
      startLine: block.startLine,
      endLine: block.endLine,
    });
  });

  return {
    questions,
    meta,
    ranges,
    answerSectionStart,
    totalLines: allLines.length,
  };
}

/**
 * Update raw editor text when the user selects a correct option in the left preview panel.
 */
export function toggleCorrectOptionInText(
  rawText,
  questionIndex,
  optIndex,
  prevQuestions = [],
  defaultCategoryId = null,
) {
  const normalized = normalizeEditorText(rawText);
  const parsed = parseTextToQuestions(normalized, prevQuestions, defaultCategoryId);
  const targetMeta = parsed.meta[questionIndex];
  const targetQuestion = parsed.questions[questionIndex];

  if (!targetMeta || !targetQuestion || !targetMeta.optionOffsets[optIndex]) {
    const fallbackQuestions = prevQuestions.map((q, qIdx) => {
      if (qIdx !== questionIndex) return q;
      const options = (q.options || []).map((opt, idx) => ({
        ...opt,
        is_correct: idx === optIndex,
      }));
      const errors = validateQuestion({ ...q, options });
      return {
        ...q,
        options,
        answer_key_errors: [],
        errors,
        has_error: errors.length > 0,
      };
    });
    const serialized = serializeQuestionsWithRanges(fallbackQuestions);
    return {
      text: serialized.text,
      questions: fallbackQuestions,
      ranges: serialized.ranges,
    };
  }

  const chosenLabel = targetMeta.optionOffsets[optIndex].label;
  const splices = [];

  targetMeta.optionOffsets.forEach((optOffset, idx) => {
    const replacement = idx === optIndex ? '*' : '';
    splices.push({
      start: optOffset.markerStart,
      end: optOffset.labelStart,
      replacement,
    });
  });

  targetMeta.inlineKeyRanges.forEach((range) => {
    let start = range.start;
    let end = range.end;
    if (
      start > 0 &&
      normalized[start - 1] === '\n' &&
      (normalized[end] === '\n' || end === normalized.length)
    ) {
      start -= 1;
    }
    splices.push({ start, end, replacement: '' });
  });

  if (parsed.answerSectionStart !== null && targetMeta.hasBottomKey) {
    const bodyPart = normalized.slice(0, parsed.answerSectionStart);
    const keySectionPart = normalized.slice(parsed.answerSectionStart);
    const qNum = targetMeta.number;
    const keyReplaceRegex = new RegExp(
      `((?:^|[;\\s]+)${qNum}[ \\t]*[.:\\-=)]?[ \\t]*)([^\\s;\\d]*)`,
      'gu',
    );
    const updatedKeySection = keySectionPart.replace(keyReplaceRegex, `$1${chosenLabel}`);
    splices.push({
      start: bodyPart.length,
      end: normalized.length,
      replacement: updatedKeySection,
    });
  }

  splices.sort((a, b) => b.start - a.start || b.end - a.end);
  let nextText = normalized;
  splices.forEach(({ start, end, replacement }) => {
    nextText = nextText.slice(0, start) + replacement + nextText.slice(end);
  });

  const reparsed = parseTextToQuestions(nextText, prevQuestions, defaultCategoryId);
  return {
    text: nextText,
    questions: reparsed.questions,
    ranges: reparsed.ranges,
  };
}

/**
 * Find the question index corresponding to the editor cursor offset.
 */
export function findQuestionIndexAtOffset(offset, ranges = []) {
  if (!ranges.length) return -1;
  // Parsed ranges can share a boundary. A question's start takes precedence.
  for (let i = ranges.length - 1; i >= 0; i -= 1) {
    if (offset >= ranges[i].startOffset && offset <= ranges[i].endOffset) {
      return ranges[i].questionIndex;
    }
  }
  if (offset < ranges[0].startOffset) return 0;
  return ranges[ranges.length - 1].questionIndex;
}
