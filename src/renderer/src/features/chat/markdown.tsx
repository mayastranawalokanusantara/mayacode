import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Check, Copy } from 'lucide-react';

function CodeBlock({ children, className }: { children?: React.ReactNode; className?: string }): React.JSX.Element {
  const [copied, setCopied] = useState(false);
  const text = String(children ?? '').replace(/\n$/, '');
  const language = /language-([\w-]+)/.exec(className ?? '')?.[1] ?? 'text';

  async function copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard can be unavailable in some sessions */
    }
  }

  return (
    <div className="my-3 overflow-hidden rounded-lg border border-line bg-[var(--code-bg)]">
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
      <pre className="overflow-x-auto p-3 font-mono text-[12px] leading-[1.65]">
        <code>{text}</code>
      </pre>
    </div>
  );
}

export function Markdown({ content }: { content: string }): React.JSX.Element {
  return (
    <div className="text-[13.5px] leading-[1.7] text-ink">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          p: ({ children }) => <p className="mb-2.5 last:mb-0">{children}</p>,
          h1: ({ children }) => <h1 className="mb-2 mt-4 text-[17px] font-semibold tracking-[-0.01em]">{children}</h1>,
          h2: ({ children }) => <h2 className="mb-2 mt-4 text-[15px] font-semibold">{children}</h2>,
          h3: ({ children }) => <h3 className="mb-1.5 mt-3 text-[13.5px] font-semibold">{children}</h3>,
          ul: ({ children }) => <ul className="mb-2.5 list-disc space-y-1 pl-5">{children}</ul>,
          ol: ({ children }) => <ol className="mb-2.5 list-decimal space-y-1 pl-5">{children}</ol>,
          li: ({ children }) => <li className="leading-[1.65]">{children}</li>,
          a: ({ children, href }) => (
            <a href={href} className="underline decoration-line-strong underline-offset-2 hover:decoration-ink" target="_blank" rel="noreferrer">
              {children}
            </a>
          ),
          blockquote: ({ children }) => (
            <blockquote className="my-2 border-l-2 border-line-strong pl-3 text-ink-muted">{children}</blockquote>
          ),
          table: ({ children }) => (
            <div className="my-3 overflow-x-auto rounded-lg border border-line">
              <table className="w-full border-collapse text-[12.5px]">{children}</table>
            </div>
          ),
          th: ({ children }) => <th className="border-b border-line px-2.5 py-1.5 text-left font-medium">{children}</th>,
          td: ({ children }) => <td className="border-b border-line px-2.5 py-1.5 align-top last:border-b-0">{children}</td>,
          code: ({ className, children }) =>
            className?.includes('language-') ? (
              <CodeBlock className={className}>{children}</CodeBlock>
            ) : (
              <code className="rounded bg-[var(--code-bg)] px-1 py-0.5 font-mono text-[12px]">{children}</code>
            ),
          pre: ({ children }) => <>{children}</>,
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
