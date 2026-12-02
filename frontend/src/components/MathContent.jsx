import React, { useMemo } from 'react';
import katex from 'katex';
import DOMPurify from 'dompurify';
import 'katex/dist/katex.min.css';

/**
 * Component to safely render HTML with inline ($...$) and block ($$...$$) LaTeX formulas
 */
export default function MathContent({ content, className = '' }) {
  const renderedHtml = useMemo(() => {
    if (!content) return '';

    let text = String(content);

    // 1. Replace block math: $$...$$
    text = text.replace(/\$\$([\s\S]*?)\$\$/g, (match, formula) => {
      try {
        return katex.renderToString(formula.trim(), {
          displayMode: true,
          throwOnError: false,
        });
      } catch {
        return `<span class="katex-error">${match}</span>`;
      }
    });

    // 2. Replace inline math: $...$ (avoiding monetary prose like "$100 lên $150")
    text = text.replace(/\$(?!\s)([^$\n]+?)(?<!\s)\$/g, (match, formula) => {
      const trimmed = formula.trim();
      if (/^\d[\d.,]*\s+\p{L}/u.test(trimmed)) {
        return match;
      }
      try {
        return katex.renderToString(trimmed, {
          displayMode: false,
          throwOnError: false,
        });
      } catch {
        return `<span class="katex-error">${match}</span>`;
      }
    });

    // 3. Purify HTML to prevent XSS while allowing KaTeX tags and <img>
    return DOMPurify.sanitize(text, {
      ADD_TAGS: ['span', 'math', 'mrow', 'annotation', 'semantics', 'msub', 'msup', 'mfrac', 'mi', 'mo', 'mn', 'img', 'table', 'tr', 'td', 'th', 'tbody', 'thead'],
      ADD_ATTR: ['class', 'style', 'src', 'alt', 'width', 'height', 'xmlns', 'display'],
    });
  }, [content]);

  return (
    <div
      className={`math-content ${className}`}
      dangerouslySetInnerHTML={{ __html: renderedHtml }}
    />
  );
}

