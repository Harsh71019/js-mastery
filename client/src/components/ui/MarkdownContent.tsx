import React from 'react'

interface MarkdownContentProps {
  readonly content: string
}

const renderInlineFormatting = (text: string): React.ReactNode => {
  const tokens = text.split(/(\*\*[^*]+\*\*|\*[^*\n]+\*)/g)
  return tokens.map((token, idx) => {
    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-text-primary">
          {token.slice(2, -2)}
        </strong>
      )
    }
    if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
      return (
        <em key={idx} className="italic text-text-primary/90">
          {token.slice(1, -1)}
        </em>
      )
    }
    return <React.Fragment key={idx}>{token}</React.Fragment>
  })
}

/**
 * A lightweight component to render simple Markdown patterns found in problems:
 * - Triple backticks (```js ... ```) for code blocks
 * - Single backticks (`code`) for inline code
 * - **bold** and *italic* emphasis
 * - Newlines for line breaks
 */
export const MarkdownContent = ({ content }: MarkdownContentProps): React.JSX.Element | null => {
  if (!content) return null

  // Split by code blocks first
  const parts = content.split(/(```[\s\S]*?```|`[^`]*`)/g)

  return (
    <div className="w-full text-text-secondary text-sm leading-7 [overflow-wrap:anywhere]">
      {parts.map((part, index) => {
        if (part.startsWith('```')) {
          // Block Code
          const code = part.replace(/^```(?:javascript|js|ts)?\n?|\n?```$/g, '').trim()
          return (
            <div key={index} className="relative rounded border border-border-default bg-bg-secondary overflow-hidden my-2 w-full max-w-full">
              <div className="flex items-center justify-between px-3 py-1.5 border-b border-border-default bg-bg-tertiary/30">
                <span className="text-text-tertiary text-[10px] uppercase tracking-wide font-medium">JavaScript</span>
                <span className="text-[10px] font-medium text-accent-amber bg-accent-amber/10 px-1.5 py-0.5 rounded">JS</span>
              </div>
              <div className="overflow-x-auto w-full scrollbar-thin">
                <pre className="px-4 py-4 text-[13px] font-jetbrains text-text-primary leading-relaxed whitespace-pre min-w-max">
                  {code}
                </pre>
              </div>
            </div>
          )
        } else if (part.startsWith('`')) {
          // Inline Code
          const inlineCode = part.replace(/^`|`$/g, '')
          return (
            <code key={index} className="px-1.5 py-0.5 rounded bg-bg-tertiary text-accent-amber font-jetbrains text-[13px] border border-border-default/50">
              {inlineCode}
            </code>
          )
        } else {
          return <span key={index} className="whitespace-pre-line">{renderInlineFormatting(part)}</span>
        }
      })}
    </div>
  )
}
