import { useState } from 'react';

export default function SnippetCard({ snippet }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(snippet.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <div className="snippet-card">
      {snippet.context_before && (
        <div className="snippet-context">💬 {snippet.context_before.slice(0, 150)}{snippet.context_before.length > 150 ? '…' : ''}</div>
      )}
      <div className="snippet-header">
        <span className="snippet-lang">{snippet.language || 'text'}</span>
        <button className={`copy-btn ${copied ? 'copied' : ''}`} onClick={copy}>
          {copied ? '✓ Copied' : 'Copy'}
        </button>
      </div>
      <pre className="snippet-code"><code>{snippet.content}</code></pre>
    </div>
  );
}
