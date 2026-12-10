import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
} from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { Decoration, EditorView, ViewPlugin } from '@codemirror/view';
import { Compartment, EditorState } from '@codemirror/state';
import { redo, undo } from '@codemirror/commands';
import { openSearchPanel, search } from '@codemirror/search';
import { Button, Dropdown, Space, Tooltip } from 'antd';
import {
  BulbOutlined,
  FormatPainterOutlined,
  FunctionOutlined,
  PlusOutlined,
  RedoOutlined,
  SearchOutlined,
  UndoOutlined,
} from '@ant-design/icons';

const FORMULA_SNIPPETS = [
  {
    key: 'inline',
    label: 'Công thức inline ($...$)',
    snippet: '$  $',
    cursorOffset: 2,
  },
  {
    key: 'block',
    label: 'Công thức khối ($$...$$)',
    snippet: '$$\n\n$$',
    cursorOffset: 3,
  },
  {
    key: 'frac',
    label: 'Phân số (\\frac{a}{b})',
    snippet: '$\\frac{a}{b}$',
    cursorOffset: 7,
  },
  {
    key: 'sqrt',
    label: 'Căn bậc hai (\\sqrt{x})',
    snippet: '$\\sqrt{x}$',
    cursorOffset: 7,
  },
  {
    key: 'power',
    label: 'Số mũ (x^{2})',
    snippet: '$x^{2}$',
    cursorOffset: 4,
  },
  {
    key: 'subscript',
    label: 'Chỉ số dưới (x_{1})',
    snippet: '$x_{1}$',
    cursorOffset: 4,
  },
  {
    key: 'integral',
    label: 'Tích phân (\\int_{a}^{b})',
    snippet: '$\\int_{a}^{b} f(x)\\,dx$',
    cursorOffset: 12,
  },
];

const VIETNAMESE_EDITOR_PHRASES = EditorState.phrases.of({
  Find: 'Tìm kiếm...',
  Replace: 'Thay thế bằng...',
  next: 'Tiếp',
  previous: 'Trước',
  all: 'Tất cả',
  'match case': 'Phân biệt hoa/thường',
  regexp: 'Regex',
  'by word': 'Nguyên từ',
  replace: 'Thay',
  'replace all': 'Thay tất cả',
  close: 'Đóng',
  'Go to line': 'Đi tới dòng',
  go: 'Đi',
  'current match': 'Kết quả hiện tại',
  'on line': 'trên dòng',
});

const examEditorTheme = EditorView.theme({
  '&': {
    height: '100%',
    fontSize: '14px',
    backgroundColor: 'var(--bg-surface)',
    color: 'var(--text-primary)',
  },
  '&.cm-focused': {
    outline: '2px solid var(--brand-primary)',
    outlineOffset: '-2px',
  },
  '.cm-scroller': {
    fontFamily: "'Be Vietnam Pro', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    lineHeight: '1.7',
    overflow: 'auto',
  },
  '.cm-content': {
    padding: '12px 0 40px',
    caretColor: 'var(--brand-primary)',
  },
  '.cm-line': {
    padding: '0 16px 0 12px',
    borderLeft: '3px solid transparent',
  },
  '.cm-gutters': {
    backgroundColor: 'var(--bg-subtle)',
    color: 'var(--text-muted)',
    borderRight: '1px solid var(--border-subtle)',
    fontFamily: "ui-monospace, 'Cascadia Mono', Consolas, monospace",
    fontSize: '12px',
    minWidth: '46px',
  },
  '.cm-gutterElement': {
    padding: '0 10px 0 6px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  '.cm-activeLine': {
    backgroundColor: 'color-mix(in srgb, var(--bg-hover) 55%, transparent)',
  },
  '.cm-activeLineGutter': {
    backgroundColor: 'var(--brand-soft)',
    color: 'var(--brand-primary)',
    fontWeight: '700',
  },
  '.cm-selectionBackground, ::selection': {
    backgroundColor: 'var(--brand-selected) !important',
  },
  '.cm-cursor': {
    borderLeftColor: 'var(--brand-primary)',
  },
  '.cm-placeholder': {
    color: 'var(--text-muted)',
  },
  '.cm-panels': {
    backgroundColor: 'var(--bg-subtle)',
    color: 'var(--text-primary)',
    borderBottom: '1px solid var(--border-color)',
  },
  '.cm-panels.cm-panels-top': {
    borderBottom: '1px solid var(--border-color)',
  },
  '.cm-search': {
    padding: '8px 12px',
    fontSize: '12.5px',
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '6px',
  },
  '.cm-search input.cm-textfield': {
    border: '1px solid var(--border-control)',
    borderRadius: '6px',
    padding: '3px 8px',
    fontSize: '12.5px',
    backgroundColor: 'var(--bg-surface)',
    color: 'var(--text-primary)',
  },
  '.cm-search button.cm-button': {
    backgroundImage: 'none',
    backgroundColor: 'var(--bg-surface)',
    border: '1px solid var(--border-control)',
    borderRadius: '6px',
    padding: '3px 8px',
    fontSize: '12px',
    fontWeight: '600',
    color: 'var(--text-secondary)',
    cursor: 'pointer',
  },
  '.cm-search button.cm-button:hover': {
    borderColor: 'var(--brand-primary)',
    color: 'var(--brand-primary)',
    backgroundColor: 'var(--brand-soft)',
  },
  '.cm-search label': {
    fontSize: '12px',
    color: 'var(--text-secondary)',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
  },
  '.cm-exam-active-question-line': {
    backgroundColor: 'color-mix(in srgb, var(--brand-soft) 60%, transparent)',
    borderLeftColor: 'var(--brand-border)',
  },
  '.cm-exam-question-heading': {
    color: 'var(--brand-primary)',
    fontWeight: '700',
    backgroundColor: 'var(--brand-soft)',
    borderRadius: '4px',
    padding: '1px 4px',
  },
  '.cm-exam-option-label': {
    color: 'var(--text-secondary)',
    fontWeight: '700',
  },
  '.cm-exam-option-correct': {
    color: 'var(--success)',
    fontWeight: '700',
    backgroundColor: 'var(--success-soft)',
    borderRadius: '4px',
    padding: '1px 4px',
  },
  '.cm-exam-option-correct-line': {
    backgroundColor: 'color-mix(in srgb, var(--success-soft) 55%, transparent)',
  },
  '.cm-exam-explanation': {
    color: 'var(--purple)',
    fontWeight: '700',
    backgroundColor: 'var(--purple-soft)',
    borderRadius: '4px',
    padding: '1px 4px',
  },
  '.cm-exam-key-marker': {
    color: 'var(--warning)',
    fontWeight: '600',
    backgroundColor: 'var(--warning-soft)',
    borderRadius: '4px',
    padding: '1px 4px',
  },
  '.cm-exam-math': {
    color: 'var(--success)',
    backgroundColor: 'var(--success-soft)',
    borderRadius: '3px',
    fontFamily: "ui-monospace, 'Cascadia Mono', Consolas, monospace",
    fontSize: '13px',
  },
  '.cm-exam-html-tag': {
    color: 'var(--text-muted)',
    backgroundColor: 'var(--bg-subtle)',
    borderRadius: '4px',
    fontFamily: "ui-monospace, 'Cascadia Mono', Consolas, monospace",
    fontSize: '12px',
  },
});

const HEADING_MARK = Decoration.mark({ class: 'cm-exam-question-heading' });
const OPTION_MARK = Decoration.mark({ class: 'cm-exam-option-label' });
const CORRECT_OPTION_MARK = Decoration.mark({ class: 'cm-exam-option-correct' });
const CORRECT_OPTION_LINE = Decoration.line({ class: 'cm-exam-option-correct-line' });
const EXPLANATION_MARK = Decoration.mark({ class: 'cm-exam-explanation' });
const KEY_MARKER_MARK = Decoration.mark({ class: 'cm-exam-key-marker' });
const MATH_MARK = Decoration.mark({ class: 'cm-exam-math' });
const HTML_TAG_MARK = Decoration.mark({ class: 'cm-exam-html-tag' });
const ACTIVE_QUESTION_LINE = Decoration.line({ class: 'cm-exam-active-question-line' });

function buildExamSyntaxDecorations(view, practice) {
  const decos = [];
  const seenLines = new Set();

  for (const { from, to } of view.visibleRanges) {
    let pos = from;
    while (pos <= to) {
      const line = view.state.doc.lineAt(pos);
      if (!seenLines.has(line.from)) {
        seenLines.add(line.from);
        const text = line.text;

        const headingMatch =
          /^([ \t]*)((?:Câu|Cau)\s*\d+\s*[.:)\-–—]?|Question\s*\d+\s*[.:)\-–—]?)/i.exec(text);
        if (headingMatch) {
          const start = line.from + headingMatch[1].length;
          const end = start + headingMatch[2].length;
          decos.push(HEADING_MARK.range(start, end));
        }

        const expMatch =
          /^([ \t]*)((?:Lời\s*giải|Giải\s*thích|Hướng\s*dẫn\s*giải)(?:[ \t]*[:.]|(?=[ \t]*$)))/i.exec(
            text,
          );
        if (expMatch) {
          const start = line.from + expMatch[1].length;
          const end = start + expMatch[2].length;
          decos.push(EXPLANATION_MARK.range(start, end));
        }

        const sectionMatch =
          /^([ \t]*)(-{2,}\s*HẾT\s*-{2,}|(?:Bảng\s*)?Đáp\s*án(?:\s*(?:chi\s*tiết|trắc\s*nghiệm))?\s*:?|Answer\s*key\s*:?)[ \t]*$/i.exec(
            text,
          );
        if (!practice && sectionMatch) {
          const start = line.from + sectionMatch[1].length;
          const end = start + sectionMatch[2].length;
          decos.push(KEY_MARKER_MARK.range(start, end));
        }

        const inlineKeyRegex =
          /\[?[ \t]*(?:Đáp\s*án|ĐA|Answer)[ \t]*[:-][ \t]*[A-Z?]+(?:[ \t]*[,/][ \t]*[A-Z?]+)*[ \t]*\]?/giu;
        let inlineMatch;
        while (!practice && (inlineMatch = inlineKeyRegex.exec(text)) !== null) {
          decos.push(
            KEY_MARKER_MARK.range(
              line.from + inlineMatch.index,
              line.from + inlineMatch.index + inlineMatch[0].length,
            ),
          );
        }

        const tagRanges = [];
        const imgTagRegex = /<img\b[^>]*>/gi;
        let tagMatch;
        while ((tagMatch = imgTagRegex.exec(text)) !== null) {
          tagRanges.push({ start: tagMatch.index, end: tagMatch.index + tagMatch[0].length });
          decos.push(
            HTML_TAG_MARK.range(
              line.from + tagMatch.index,
              line.from + tagMatch.index + tagMatch[0].length,
            ),
          );
        }

        const optionRegex = practice
          ? /(?<=^[ \t]*)(\*?)(?:[A-Z]|\["(?:[^"\\]|\\.)*"\])[.)](?=[ \t]|$)/gu
          : /(?<!\S)(\*?)([A-D])[.)]/g;
        const lineOptions = [];
        let optMatch;
        while ((optMatch = optionRegex.exec(text)) !== null) {
          const idx = optMatch.index;
          if (tagRanges.some((r) => idx >= r.start && idx < r.end)) continue;
          lineOptions.push({
            index: idx,
            length: optMatch[0].length,
            isCorrect: optMatch[1] === '*',
          });
        }

        lineOptions.forEach((opt) => {
          const mark = opt.isCorrect ? CORRECT_OPTION_MARK : OPTION_MARK;
          decos.push(mark.range(line.from + opt.index, line.from + opt.index + opt.length));
        });

        if (lineOptions.length === 1 && lineOptions[0].isCorrect) {
          decos.push(CORRECT_OPTION_LINE.range(line.from));
        }

        const mathRegex = /\$\$[^$\n]+\$\$|\$[^$\n]+\$/g;
        let mathMatch;
        while ((mathMatch = mathRegex.exec(text)) !== null) {
          const idx = mathMatch.index;
          if (tagRanges.some((r) => idx >= r.start && idx < r.end)) continue;
          decos.push(
            MATH_MARK.range(line.from + idx, line.from + idx + mathMatch[0].length),
          );
        }
      }
      if (line.to >= to) break;
      pos = line.to + 1;
    }
  }

  return Decoration.set(decos, true);
}

const examSyntaxPlugin = (practice) => ViewPlugin.fromClass(
  class {
    constructor(view) {
      this.decorations = buildExamSyntaxDecorations(view, practice);
    }

    update(update) {
      if (update.docChanged || update.viewportChanged) {
        this.decorations = buildExamSyntaxDecorations(update.view, practice);
      }
    }
  },
  {
    decorations: (plugin) => plugin.decorations,
  },
);

function buildActiveQuestionExtension(activeRange) {
  if (!activeRange || activeRange.startLine < 0) {
    return [];
  }

  const startLineNum = activeRange.startLine + 1;
  const endLineNum = activeRange.endLine + 1;

  return ViewPlugin.fromClass(
    class {
      constructor(view) {
        this.decorations = this.compute(view);
      }

      update(update) {
        if (update.docChanged || update.viewportChanged) {
          this.decorations = this.compute(update.view);
        }
      }

      compute(view) {
        const decos = [];
        const totalLines = view.state.doc.lines;
        const fromLine = Math.max(1, Math.min(startLineNum, totalLines));
        const toLine = Math.max(fromLine, Math.min(endLineNum, totalLines));
        for (let ln = fromLine; ln <= toLine; ln += 1) {
          const line = view.state.doc.line(ln);
          decos.push(ACTIVE_QUESTION_LINE.range(line.from));
        }
        return Decoration.set(decos, true);
      }
    },
    {
      decorations: (plugin) => plugin.decorations,
    },
  );
}

const BASIC_SETUP_OPTIONS = {
  lineNumbers: true,
  highlightActiveLineGutter: true,
  highlightSpecialChars: true,
  history: true,
  foldGutter: false,
  drawSelection: true,
  dropCursor: true,
  allowMultipleSelections: false,
  indentOnInput: false,
  syntaxHighlighting: false,
  bracketMatching: true,
  closeBrackets: true,
  autocompletion: false,
  rectangularSelection: false,
  crosshairCursor: false,
  highlightActiveLine: true,
  highlightSelectionMatches: true,
  closeBracketsKeymap: true,
  defaultKeymap: true,
  searchKeymap: true,
  historyKeymap: true,
  foldKeymap: false,
  completionKeymap: false,
  lintKeymap: false,
};

const ExamTextEditor = forwardRef(function ExamTextEditor(
  {
    value,
    onChange,
    onCursorChange,
    onNormalize,
    questionRanges = [],
    activeQuestionIndex = -1,
    totalQuestions = 0,
    practice = false,
  },
  ref,
) {
  const editorViewRef = useRef(null);
  const editorScrollTargetRef = useRef(null);
  const activeCompartment = useMemo(() => new Compartment(), []);
  const prevActiveRangeRef = useRef({ startLine: -1, endLine: -1 });

  const lineCount = useMemo(() => String(value || '').split('\n').length, [value]);

  const activeRange = useMemo(
    () =>
      activeQuestionIndex >= 0
        ? questionRanges.find((r) => r.questionIndex === activeQuestionIndex) || null
        : null,
    [questionRanges, activeQuestionIndex],
  );

  const extensions = useMemo(
    () => [
      VIETNAMESE_EDITOR_PHRASES,
      EditorView.lineWrapping,
      search({ top: true }),
      examEditorTheme,
      examSyntaxPlugin(practice),
      EditorView.scrollHandler.of((view, range, { yMargin }) => {
        if (editorScrollTargetRef.current !== range.head) return false;

        editorScrollTargetRef.current = null;
        view.scrollDOM.scrollTop = view.lineBlockAt(range.head).top + view.documentPadding.top - yMargin;
        return true;
      }),
      activeCompartment.of(buildActiveQuestionExtension(null)),
    ],
    [activeCompartment, practice],
  );

  useEffect(() => {
    const view = editorViewRef.current;
    if (!view) return;

    const nextStart = activeRange ? activeRange.startLine : -1;
    const nextEnd = activeRange ? activeRange.endLine : -1;
    if (
      prevActiveRangeRef.current.startLine === nextStart &&
      prevActiveRangeRef.current.endLine === nextEnd
    ) {
      return;
    }

    prevActiveRangeRef.current = { startLine: nextStart, endLine: nextEnd };
    view.dispatch({
      effects: activeCompartment.reconfigure(buildActiveQuestionExtension(activeRange)),
    });
  }, [activeRange, activeCompartment]);

  useImperativeHandle(
    ref,
    () => ({
      scrollToQuestion(qIndex, shouldFocus = false, { onlyEditor = false } = {}) {
        const view = editorViewRef.current;
        const range = questionRanges.find((r) => r.questionIndex === qIndex);
        if (!view || !range) return;

        const targetPos = Math.max(0, Math.min(range.startOffset, view.state.doc.length));
        editorScrollTargetRef.current = onlyEditor ? targetPos : null;
        view.dispatch({
          selection: shouldFocus || onlyEditor ? { anchor: targetPos } : undefined,
          effects: EditorView.scrollIntoView(targetPos, { y: 'start', yMargin: 24 }),
        });
        if (shouldFocus) {
          view.focus();
        }
      },
    }),
    [questionRanges],
  );

  const handleCreateEditor = useCallback(
    (view) => {
      editorViewRef.current = view;
      if (activeRange) {
        prevActiveRangeRef.current = {
          startLine: activeRange.startLine,
          endLine: activeRange.endLine,
        };
        view.dispatch({
          effects: activeCompartment.reconfigure(buildActiveQuestionExtension(activeRange)),
        });
      }
    },
    [activeRange, activeCompartment],
  );

  const handleEditorChange = useCallback(
    (nextValue, viewUpdate) => {
      const cursorPos = viewUpdate?.state?.selection?.main?.head ?? 0;
      onChange(nextValue, cursorPos);
    },
    [onChange],
  );

  const handleEditorUpdate = useCallback(
    (viewUpdate) => {
      if (viewUpdate.selectionSet && !viewUpdate.docChanged && onCursorChange) {
        onCursorChange(viewUpdate.state.selection.main.head);
      }
    },
    [onCursorChange],
  );

  const insertAtCursor = useCallback(
    (snippet, cursorShift) => {
      const view = editorViewRef.current;
      if (!view) {
        const current = value || '';
        const nextValue = current + snippet;
        onChange(nextValue, current.length + (cursorShift ?? snippet.length));
        return;
      }

      const { from, to } = view.state.selection.main;
      const anchor = from + (cursorShift ?? snippet.length);
      view.dispatch({
        changes: { from, to, insert: snippet },
        selection: { anchor },
        scrollIntoView: true,
      });
      view.focus();
    },
    [value, onChange],
  );

  const handleAppendQuestion = useCallback(() => {
    const view = editorViewRef.current;
    const current = view ? view.state.doc.toString() : value || '';
    const maxQuestionNumber = (questionRanges || []).reduce(
      (max, r) => (typeof r.questionNumber === 'number' && r.questionNumber > max ? r.questionNumber : max),
      0,
    );
    const nextNum = Math.max(maxQuestionNumber, totalQuestions) + 1;
    let separator = '';
    if (current.trim().length > 0) {
      if (current.endsWith('\n\n')) separator = '';
      else if (current.endsWith('\n')) separator = '\n';
      else separator = '\n\n';
    }
    const header = `Câu ${nextNum}: `;
    const block = `${separator}${header}\n*A. \nB. \nC. \nD. `;
    const cursorPos = current.length + separator.length + header.length;

    if (view) {
      view.dispatch({
        changes: { from: current.length, to: current.length, insert: block },
        selection: { anchor: cursorPos },
        scrollIntoView: true,
      });
      view.focus();
    } else {
      onChange(current + block, cursorPos);
    }
  }, [value, totalQuestions, questionRanges, onChange]);

  const handleUndo = useCallback(() => {
    const view = editorViewRef.current;
    if (!view) return;
    undo(view);
    view.focus();
  }, []);

  const handleRedo = useCallback(() => {
    const view = editorViewRef.current;
    if (!view) return;
    redo(view);
    view.focus();
  }, []);

  const handleOpenSearch = useCallback(() => {
    const view = editorViewRef.current;
    if (!view) return;
    openSearchPanel(view);
  }, []);

  const formulaMenuItems = FORMULA_SNIPPETS.map((item) => ({
    key: item.key,
    label: item.label,
    onClick: () => insertAtCursor(item.snippet, item.cursorOffset),
  }));

  return (
    <div className="exam-editor-shell">
      <div className="exam-editor-toolbar">
        <Space size={6} wrap>
          <Button
            size="small"
            type="primary"
            ghost
            icon={<PlusOutlined />}
            onClick={handleAppendQuestion}
          >
            Thêm câu mới
          </Button>

          <Tooltip title="Đánh số lại Câu 1..N, căn chỉnh mỗi phương án một dòng và dọn khoảng trắng thừa">
            <Button
              size="small"
              icon={<FormatPainterOutlined />}
              onClick={onNormalize}
              disabled={totalQuestions === 0}
            >
              Chuẩn hóa
            </Button>
          </Tooltip>

          <Dropdown menu={{ items: formulaMenuItems }} trigger={['click']}>
            <Button size="small" icon={<FunctionOutlined />}>
              Chèn công thức
            </Button>
          </Dropdown>

          <Tooltip title="Chèn dòng Lời giải tại vị trí con trỏ">
            <Button
              size="small"
              icon={<BulbOutlined />}
              onClick={() => insertAtCursor('\nLời giải: ', 11)}
            >
              + Lời giải
            </Button>
          </Tooltip>

          <Tooltip title="Hoàn tác (Ctrl+Z)">
            <Button size="small" icon={<UndoOutlined />} onClick={handleUndo} aria-label="Hoàn tác" />
          </Tooltip>

          <Tooltip title="Làm lại (Ctrl+Y)">
            <Button size="small" icon={<RedoOutlined />} onClick={handleRedo} aria-label="Làm lại" />
          </Tooltip>

          <Tooltip title="Tìm kiếm & thay thế trong văn bản (Ctrl+F)">
            <Button
              size="small"
              icon={<SearchOutlined />}
              onClick={handleOpenSearch}
              aria-label="Tìm và thay thế"
            >
              Tìm
            </Button>
          </Tooltip>
        </Space>

        <div className="exam-editor-status">
          {activeRange ? (
            <span className="app-pill app-pill--blue">
              Câu {activeRange.questionNumber ?? activeRange.questionIndex + 1} · Dòng{' '}
              {activeRange.startLine + 1}
            </span>
          ) : (
            <span className="app-pill app-pill--slate">{lineCount} dòng</span>
          )}
        </div>
      </div>

      <div className="exam-editor-codemirror">
        <CodeMirror
          value={value}
          height="100%"
          theme="none"
          extensions={extensions}
          basicSetup={BASIC_SETUP_OPTIONS}
          indentWithTab={false}
          placeholder={
            'Câu 1: Nội dung câu hỏi...\n*A. Phương án đúng có dấu * phía trước\nB. Phương án B\nC. Phương án C\nD. Phương án D\nLời giải: Giải thích (nếu có)'
          }
          onCreateEditor={handleCreateEditor}
          onChange={handleEditorChange}
          onUpdate={handleEditorUpdate}
        />
      </div>

      <div className="exam-editor-footer">
        <span>
          Cú pháp nhanh: <code>Câu 1:</code> đầu câu hỏi · dấu <code>*</code> trước đáp án đúng (VD:{' '}
          <code>*A.</code>) · công thức bọc trong <code>$...$</code> · <code>Lời giải:</code> ở cuối câu ·{' '}
          <code>Ctrl+F</code> để tìm &amp; thay thế.
          {practice && <> Nhãn tùy chỉnh viết dạng <code>["ĐÚNG"].</code>. Thêm <code>\</code> trước dòng nội dung trùng cú pháp.</>}
        </span>
      </div>
    </div>
  );
});

export default ExamTextEditor;
