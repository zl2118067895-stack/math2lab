import React, { useMemo } from 'react';
import { renderMixedMathToHtml } from './MathText';

interface MarkdownMathViewProps {
  content: string;
  className?: string;
}

type Block =
  | { type: 'h1' | 'h2' | 'h3'; text: string }
  | { type: 'quote'; text: string }
  | { type: 'ul'; items: string[] }
  | { type: 'ol'; items: string[] }
  | { type: 'math'; latex: string }
  | { type: 'code'; code: string }
  | { type: 'hr' }
  | { type: 'p'; text: string };

function parseMarkdownBlocks(raw: string): Block[] {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  const blocks: Block[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const buf: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        buf.push(lines[i]);
        i++;
      }
      i++;
      blocks.push({ type: 'code', code: buf.join('\n') });
      continue;
    }

    // Multi-line display math block $$ ... $$
    if (trimmed.startsWith('$$')) {
      if (trimmed.endsWith('$$') && trimmed.length > 4) {
        blocks.push({ type: 'math', latex: trimmed });
        i++;
        continue;
      }
      const buf: string[] = [trimmed];
      i++;
      while (i < lines.length) {
        buf.push(lines[i]);
        if (lines[i].trim().endsWith('$$')) {
          i++;
          break;
        }
        i++;
      }
      blocks.push({ type: 'math', latex: buf.join('\n') });
      continue;
    }

    if (/^---+$/.test(trimmed)) {
      blocks.push({ type: 'hr' });
      i++;
      continue;
    }

    if (trimmed.startsWith('### ')) {
      blocks.push({ type: 'h3', text: trimmed.slice(4) });
      i++;
      continue;
    }
    if (trimmed.startsWith('## ')) {
      blocks.push({ type: 'h2', text: trimmed.slice(3) });
      i++;
      continue;
    }
    if (trimmed.startsWith('# ')) {
      blocks.push({ type: 'h1', text: trimmed.slice(2) });
      i++;
      continue;
    }

    if (trimmed.startsWith('> ')) {
      const qLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('> ')) {
        qLines.push(lines[i].trim().slice(2));
        i++;
      }
      blocks.push({ type: 'quote', text: qLines.join('\n') });
      continue;
    }

    if (/^[-*+]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*+]\s+/, ''));
        i++;
      }
      blocks.push({ type: 'ul', items });
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      blocks.push({ type: 'ol', items });
      continue;
    }

    // Paragraph
    const pLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].trim().startsWith('#') &&
      !lines[i].trim().startsWith('>') &&
      !lines[i].trim().startsWith('```') &&
      !lines[i].trim().startsWith('$$') &&
      !/^[-*+]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim())
    ) {
      pLines.push(lines[i]);
      i++;
    }
    blocks.push({ type: 'p', text: pLines.join('\n') });
  }

  return blocks;
}

export const MarkdownMathView: React.FC<MarkdownMathViewProps> = ({ content, className = '' }) => {
  const blocks = useMemo(() => parseMarkdownBlocks(content), [content]);

  return (
    <div className={`space-y-3 text-[15px] leading-relaxed text-[#37352f] dark:text-[#e1e1de] ${className}`}>
      {blocks.map((block, idx) => {
        switch (block.type) {
          case 'h1':
            return (
              <h1
                key={idx}
                className="text-xl font-bold tracking-tight text-[#1f1f1d] dark:text-white pt-2"
                dangerouslySetInnerHTML={{ __html: renderMixedMathToHtml(block.text) }}
              />
            );
          case 'h2':
            return (
              <h2
                key={idx}
                className="text-lg font-semibold tracking-tight text-[#1f1f1d] dark:text-white pt-1.5 border-b border-[#ecebe7] dark:border-[#2e2e2c] pb-1"
                dangerouslySetInnerHTML={{ __html: renderMixedMathToHtml(block.text) }}
              />
            );
          case 'h3':
            return (
              <h3
                key={idx}
                className="text-base font-semibold text-[#2f2e2b] dark:text-[#f0f0ed] pt-1"
                dangerouslySetInnerHTML={{ __html: renderMixedMathToHtml(block.text) }}
              />
            );
          case 'quote':
            return (
              <blockquote
                key={idx}
                className="border-l-3 border-blue-500/70 bg-[#f7f6f3] dark:bg-[#232321] px-3.5 py-2.5 rounded-r-lg text-sm text-[#57544d] dark:text-[#b8b7b2]"
                dangerouslySetInnerHTML={{ __html: renderMixedMathToHtml(block.text) }}
              />
            );
          case 'ul':
            return (
              <ul key={idx} className="list-disc pl-5 space-y-1">
                {block.items.map((item, j) => (
                  <li key={j} dangerouslySetInnerHTML={{ __html: renderMixedMathToHtml(item) }} />
                ))}
              </ul>
            );
          case 'ol':
            return (
              <ol key={idx} className="list-decimal pl-5 space-y-1">
                {block.items.map((item, j) => (
                  <li key={j} dangerouslySetInnerHTML={{ __html: renderMixedMathToHtml(item) }} />
                ))}
              </ol>
            );
          case 'math':
            return (
              <div
                key={idx}
                className="overflow-x-auto py-1"
                dangerouslySetInnerHTML={{ __html: renderMixedMathToHtml(block.latex) }}
              />
            );
          case 'code':
            return (
              <pre
                key={idx}
                className="overflow-x-auto rounded-lg bg-[#f7f6f3] dark:bg-[#242422] border border-[#e9e8e4] dark:border-[#323230] p-3 text-xs font-mono"
              >
                <code>{block.code}</code>
              </pre>
            );
          case 'hr':
            return <hr key={idx} className="border-[#ecebe7] dark:border-[#2e2e2c]" />;
          case 'p':
            return (
              <p
                key={idx}
                dangerouslySetInnerHTML={{ __html: renderMixedMathToHtml(block.text) }}
              />
            );
        }
      })}
    </div>
  );
};
