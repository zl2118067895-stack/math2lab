import React, { useMemo } from 'react';
import katex from 'katex';

interface MathTextProps {
  text: string;
  className?: string;
}

interface FormulaBlockProps {
  latex: string;
  displayMode?: boolean;
  className?: string;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderInlineMarkdown(plain: string): string {
  let s = escapeHtml(plain);
  // Bold **...**
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong class="font-semibold text-[#2f2e2b] dark:text-white">$1</strong>');
  // Inline code `...`
  s = s.replace(/`([^`]+)`/g, '<code class="px-1 py-0.5 text-[0.88em] rounded bg-[#f1f0ec] dark:bg-[#2c2c2a] font-mono">$1</code>');
  // Preserve line breaks
  s = s.replace(/\n/g, '<br />');
  return s;
}

const MAX_CACHE_ENTRIES = 2400;
const mixedHtmlCache = new Map<string, string>();
const formulaBlockCache = new Map<string, string>();

function rememberCache(cache: Map<string, string>, key: string, val: string): string {
  if (cache.size >= MAX_CACHE_ENTRIES) {
    // Evict oldest ~25% cleanly
    const toDelete = Math.floor(MAX_CACHE_ENTRIES * 0.25);
    let i = 0;
    for (const k of cache.keys()) {
      cache.delete(k);
      if (++i >= toDelete) break;
    }
  }
  cache.set(key, val);
  return val;
}

export function renderMixedMathToHtml(input: string): string {
  if (!input) return '';
  const cached = mixedHtmlCache.get(input);
  if (cached !== undefined) return cached;

  // Extract math tokens into placeholders first so inline markdown (**$x$**) works cleanly
  const placeholders: string[] = [];
  const tokenRegex = /(\$\$[\s\S]+?\$\$|\$(?:\\\$|[^$\n])+?\$)/g;
  const withPlaceholders = input.replace(tokenRegex, (token) => {
    const isDisplay = token.startsWith('$$') && token.endsWith('$$');
    const expr = isDisplay ? token.slice(2, -2).trim() : token.slice(1, -1).trim();
    const fk = `${isDisplay ? 'D' : 'I'}:${expr}`;
    let rendered = formulaBlockCache.get(fk);
    if (rendered === undefined) {
      try {
        rendered = katex.renderToString(expr, {
          displayMode: isDisplay,
          throwOnError: false,
          strict: false,
        });
      } catch {
        rendered = escapeHtml(token);
      }
      rememberCache(formulaBlockCache, fk, rendered);
    }
    const idx = placeholders.push(rendered) - 1;
    return `\uE000MATH${idx}\uE001`;
  });

  const formatted = renderInlineMarkdown(withPlaceholders);
  const result = formatted.replace(/\uE000MATH(\d+)\uE001/g, (_, idxStr) => placeholders[Number(idxStr)] ?? '');
  return rememberCache(mixedHtmlCache, input, result);
}

export const MathText: React.FC<MathTextProps> = React.memo(({ text, className = '' }) => {
  const html = useMemo(() => renderMixedMathToHtml(text), [text]);
  return <span className={className} dangerouslySetInnerHTML={{ __html: html }} />;
});

MathText.displayName = 'MathText';

export const FormulaBlock: React.FC<FormulaBlockProps> = React.memo(
  ({ latex, displayMode = false, className = '' }) => {
    const html = useMemo(() => {
      const key = `${displayMode ? 'D' : 'I'}:${latex}`;
      const cached = formulaBlockCache.get(key);
      if (cached !== undefined) return cached;
      let rendered: string;
      try {
        rendered = katex.renderToString(latex, {
          displayMode,
          throwOnError: false,
          strict: false,
        });
      } catch {
        rendered = escapeHtml(latex);
      }
      return rememberCache(formulaBlockCache, key, rendered);
    }, [latex, displayMode]);

    return (
      <span
        className={`inline-block max-w-full ${displayMode ? 'block overflow-x-auto' : ''} ${className}`}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  }
);

FormulaBlock.displayName = 'FormulaBlock';
