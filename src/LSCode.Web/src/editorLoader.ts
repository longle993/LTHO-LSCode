import { lazy } from "react";
import type { DocumentInfo, Snippet } from "./bridge";

let editor: typeof import("./editor") | undefined;
let snippets: Snippet[] = [];

export async function loadEditor() {
  if (!editor) {
    editor = await import("./editor");
    editor.setEditorSnippets(snippets);
  }
  return editor;
}

export const CodeEditor = lazy(async () => ({ default: (await loadEditor()).CodeEditor }));
export const textOf = (document: DocumentInfo) => editor?.textOf(document) ?? document.text;
export const syncSavedText = (saved: DocumentInfo, submitted: string) => editor?.syncSavedText(saved, submitted);
export const disposeModel = (document: DocumentInfo) => editor?.disposeModel(document);
export const xmlIncludeBuffers = () => editor?.xmlIncludeBuffers() ?? {};
export const markSqlErrors: typeof import("./editor").markSqlErrors = (...args) => editor?.markSqlErrors(...args);

export function setEditorSnippets(value: Snippet[]) {
  snippets = value;
  editor?.setEditorSnippets(value);
}
