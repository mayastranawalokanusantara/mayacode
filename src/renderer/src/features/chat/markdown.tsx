import React, { memo, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Check, Copy } from 'lucide-react';

function languageOf(children: React.ReactNode): string {
  const child = React.Children.toArray(children)[0];
  if (!React.isValidElement(child)) {
    return 'text';
  }
  const className = (child.props as { className?: string }).className ?? '';
  return /language-([\w-]+)/.exec(className)?.[1] ?? 'text';
}

function MarkdownImage({ src, alt }: { src?: string; alt?: string }): React.JSX.Element {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <span className="my-3 inline-flex items-center rounded-md border border-line bg-surface px-2.5 py-1.5 text-[11px] text-ink-faint">
        {alt || 'Image unavailable'}
      </span>
    );
  }
  return (
    <img
      src={src}
      alt={alt ?? ''}
      onError={() => setFailed(true)}
      loading="lazy"
      decoding="async"
      className="my-3 max-h-[360px] max-w-full rounded-lg border border-line"
    />
  );
}

function CodeBlock({ children }: { children?: React.ReactNode }): React.JSX.Element {
  const [copied, setCopied] = useState(false);
  const preRef = useRef<HTMLPreElement | null>(null);
  const language = languageOf(children);

  async function copy(): Promise<void> {
    const text = preRef.current?.innerText ?? '';
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard can be unavailable in some sessions */
    }
  }

  return (
    <div className="my-4 overflow-hidden rounded-lg border border-line bg-[var(--code-bg)]">
      <div className="flex h-8 items-center justify-between border-b border-line px-3">
        <span className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-ink-faint">{language}</span>
        <button
          type="button"
          onClick={() => void copy()}
          aria-label="Copy code"
          className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[10.5px] text-ink-faint transition-colors hover:text-ink"
        >
          {copied ? <Check size={11} /> : <Copy size={11} />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre ref={preRef} className="overflow-x-auto p-3.5 font-mono text-[12px] leading-[1.7]">
        {children}
      </pre>
    </div>
  );
}

export const Markdown = memo(function Markdown({
  content,
  className,
}: {
  content: string;
  className?: string;
}): React.JSX.Element {
  return (
    <div className={`markdown-body text-ink ${className ?? 'text-[13.5px] leading-[1.7]'}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          p: ({ children }) => <p className="mb-3 last:mb-0">{children}</p>,
          h1: ({ children }) => <h1 className="mb-2.5 mt-5 text-[18px] font-semibold tracking-[-0.02em]">{children}</h1>,
          h2: ({ children }) => <h2 className="mb-2 mt-5 text-[15.5px] font-semibold tracking-[-0.01em]">{children}</h2>,
          h3: ({ children }) => <h3 className="mb-1.5 mt-4 text-[13.5px] font-semibold">{children}</h3>,
          ul: ({ children }) => <ul className="mb-3 list-disc space-y-1.5 pl-5">{children}</ul>,
          ol: ({ children }) => <ol className="mb-3 list-decimal space-y-1.5 pl-5">{children}</ol>,
          li: ({ children }) => <li className="leading-[1.7] [&>p]:mb-1 [&>p]:last:mb-0">{children}</li>,
          a: ({ children, href }) => (
            <a
              href={href}
              className="underline decoration-line-strong underline-offset-2 hover:decoration-ink"
              target="_blank"
              rel="noreferrer"
            >
              {children}
            </a>
          ),
          blockquote: ({ children }) => (
            <blockquote className="my-3 border-l-2 border-line-strong py-0.5 pl-3 text-ink-muted">{children}</blockquote>
          ),
          hr: () => <hr className="my-5 border-line" />,
          img: ({ src, alt }) => <MarkdownImage src={src} alt={alt} />,
          table: ({ children }) => (
            <div className="my-4 overflow-x-auto rounded-lg border border-line">
              <table className="w-full border-collapse text-[12.5px]">{children}</table>
            </div>
          ),
          th: ({ children }) => (
            <th className="border-b border-line bg-surface px-2.5 py-2 text-left font-medium">{children}</th>
          ),
          td: ({ children }) => (
            <td className="border-b border-line px-2.5 py-2 align-top last:border-b-0">{children}</td>
          ),
          pre: ({ children }) => <CodeBlock>{children}</CodeBlock>,
          code: ({ className, children }) => (
            <code className={`rounded bg-[var(--code-bg)] px-1 py-0.5 font-mono text-[12px] ${className ?? ''}`}>
              {children}
            </code>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
});
