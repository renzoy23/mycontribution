import React from 'react'

// Renders the tiny markup used in site.js: `**bold**` and `\n` for a line break.
export default function RichText({ text }) {
  return text.split('\n').map((line, i) => <React.Fragment key={i}>
    {i > 0 && <br />}
    {line.split(/\*\*(.+?)\*\*/).map((part, j) => j % 2 ? <strong key={j} className="font-bold">{part}</strong> : part)}
  </React.Fragment>)
}
