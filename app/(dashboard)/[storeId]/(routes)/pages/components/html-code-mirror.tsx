"use client";

import CodeMirror from "@uiw/react-codemirror";
import { html } from "@codemirror/lang-html";

const extensions = [html()];

export default function HtmlCodeMirror({ value, onChange }: { value: string; onChange: (next: string) => void }) {
  return (
    <CodeMirror
      value={value}
      height="100%"
      extensions={extensions}
      onChange={onChange}
      basicSetup={{
        lineNumbers: true,
        foldGutter: true,
        bracketMatching: true,
        closeBrackets: true,
        highlightActiveLine: true,
      }}
      className="h-full text-xs [&_.cm-editor]:h-full [&_.cm-scroller]:overflow-auto"
    />
  );
}
