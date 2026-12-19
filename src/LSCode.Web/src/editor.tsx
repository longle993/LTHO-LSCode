import { useEffect, useRef } from "react";
import * as monaco from "monaco-editor";
import EditorWorker from "monaco-editor/esm/vs/editor/editor.worker?worker";
import JsonWorker from "monaco-editor/esm/vs/language/json/json.worker?worker";
import TsWorker from "monaco-editor/esm/vs/language/typescript/ts.worker?worker";
import HtmlWorker from "monaco-editor/esm/vs/language/html/html.worker?worker";
import CssWorker from "monaco-editor/esm/vs/language/css/css.worker?worker";
import { operation, request } from "./bridge";
import type { DocumentInfo, Snippet, Target } from "./bridge";
import { xmlLanguage } from "./xmlLanguage";
import { language } from "./fileLabels";

type XmlProblem = { line: number; column: number; message: string };
export type EditorDiagnostic = XmlProblem & { severity: "error" | "warning"; owner?: string };
type ViewWidthHint = {
  field: string;
  width: number;
  columns: number[];
  layoutColumns: number[];
  columnStart: number;
  columnLength: number;
  maskStart: number;
  maskLength: number;
  fieldStart: number;
  fieldLength: number;
};
const formatViewWidths = (hint: ViewWidthHint) => {
  const parts: string[] = [],
    selected = hint.layoutColumns.slice(hint.columnStart, hint.columnStart + hint.columnLength);
  if (hint.columnStart) parts.push(hint.layoutColumns.slice(0, hint.columnStart).join(", "));
  parts.push(`[${selected.join(", ")}]`);
  if (hint.columnStart + hint.columnLength < hint.layoutColumns.length)
    parts.push(hint.layoutColumns.slice(hint.columnStart + hint.columnLength).join(", "));
  return parts.join(", ");
};
const toDiagnostic = (marker: monaco.editor.IMarker): EditorDiagnostic => ({
  line: marker.startLineNumber,
  column: marker.startColumn,
  message: marker.message,
  severity: marker.severity === monaco.MarkerSeverity.Warning ? "warning" : "error",
  owner: marker.owner,
});

(self as unknown as { MonacoEnvironment: unknown }).MonacoEnvironment = {
  getWorker: (_: string, label: string) =>
    label === "json"
      ? new JsonWorker()
      : label === "typescript" || label === "javascript"
        ? new TsWorker()
        : label === "html"
          ? new HtmlWorker()
          : label === "css" || label === "scss" || label === "less"
            ? new CssWorker()
            : new EditorWorker(),
};
const editorLanguage = (name: string) => {
  const id = language(name);
  return id === "xml" ? xmlLanguage : id;
};
const viewStates = new Map<string, monaco.editor.ICodeEditorViewState>();
const modelSources = new Map<string, { path: string | null; initialVersion: number; validate: () => void }>();
let userSqlSnippets: Snippet[] = [];
export function setEditorSnippets(snippets: Snippet[]) {
  userSqlSnippets = snippets.filter((snippet) => snippet.key.trim().startsWith("/") && snippet.body.length > 0);
}
export function xmlIncludeBuffers() {
  return Object.fromEntries(monaco.editor.getModels().flatMap((model) => {
    const source = modelSources.get(model.uri.toString());
    return source?.path && model.getVersionId() !== source.initialVersion && model.getValueLength() <= 1_000_000
      ? [[source.path, model.getValue()]] : [];
  }));
}
export const modelFor = (d: DocumentInfo) => {
  const existing = monaco.editor.getModel(
    monaco.Uri.parse("lscode://document/" + d.id),
  );
  if (existing) {
    const source = modelSources.get(existing.uri.toString());
    if (source) source.path = d.path;
    return existing;
  }
  const model = monaco.editor.createModel(
    d.text,
    editorLanguage(d.name),
    monaco.Uri.parse("lscode://document/" + d.id),
  );
  model.setEOL(
    d.newline === "CRLF"
      ? monaco.editor.EndOfLineSequence.CRLF
      : monaco.editor.EndOfLineSequence.LF,
  );
  {
    let timer: ReturnType<typeof setTimeout>;
    const validate = () => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        if (model.isDisposed()) return;
        if (model.getLanguageId() !== xmlLanguage) {
          monaco.editor.setModelMarkers(model, "xml", []);
          return;
        }
        const version = model.getVersionId(),
          text = model.getValue();
        if (text.length > 1000000) {
          monaco.editor.setModelMarkers(model, "xml", []);
          return;
        }
        try {
          const { diagnostic, warnings } = await request<{
            diagnostic: XmlProblem | null;
            warnings: XmlProblem[];
          }>("xml.diagnostics", { text, path: modelSources.get(model.uri.toString())?.path, buffers: xmlIncludeBuffers() });
          if (model.isDisposed() || version !== model.getVersionId() || model.getLanguageId() !== xmlLanguage) return;
          monaco.editor.setModelMarkers(model, "xml", (diagnostic ? [diagnostic] : warnings).map((problem) => ({
            severity: diagnostic ? monaco.MarkerSeverity.Error : monaco.MarkerSeverity.Warning,
            message: problem.message,
            startLineNumber: problem.line,
            endLineNumber: problem.line,
            startColumn: problem.column,
            endColumn: problem.column + 1,
          })));
        } catch {
          /* Native bridge errors are surfaced by the workbench; no fabricated diagnostics. */
        }
      }, 400);
    };
    const changed = model.onDidChangeContent(validate);
    const changedLanguage = model.onDidChangeLanguage(validate);
    modelSources.set(model.uri.toString(), { path: d.path, initialVersion: model.getVersionId(), validate });
    model.onWillDispose(() => {
      modelSources.delete(model.uri.toString());
      clearTimeout(timer);
      changed.dispose();
      changedLanguage.dispose();
    });
    validate();
  }
  return model;
};
export const textOf = (d: DocumentInfo) =>
  monaco.editor.getModel(monaco.Uri.parse("lscode://document/" + d.id))
    ?.getValue(monaco.editor.EndOfLinePreference.TextDefined) ?? d.text;
export function syncSavedText(saved: DocumentInfo, submittedText: string) {
  if (saved.text === submittedText) return;
  const model = monaco.editor.getModel(monaco.Uri.parse("lscode://document/" + saved.id));
  if (model?.getValue() !== submittedText) return;
  model.pushEditOperations(null, [{ range: model.getFullModelRange(), text: saved.text }], () => null);
}
export const disposeModel = (d: DocumentInfo) => {
  const uri = monaco.Uri.parse("lscode://document/" + d.id);
  targetByModel.delete(uri.toString());
  for (const key of viewStates.keys())
    if (key.startsWith(uri.toString() + "|")) viewStates.delete(key);
  monaco.editor.getModel(uri)?.dispose();
};
export function markSqlErrors(
  d: DocumentInfo,
  errors: { line: number; message: string; procedure: string }[],
  startLine = 1,
  startColumn = 1,
) {
  const model = modelFor(d);
  monaco.editor.setModelMarkers(
    model,
    "sql",
    errors
      .filter((e) => e.line > 0 && !e.procedure)
      .map((e) => ({
        severity: monaco.MarkerSeverity.Error,
        message: e.message,
        startLineNumber: Math.min(model.getLineCount(), startLine + e.line - 1),
        endLineNumber: Math.min(model.getLineCount(), startLine + e.line - 1),
        startColumn: e.line === 1 ? startColumn : 1,
        endColumn: 1000,
      })),
  );
}
const targetByModel = new Map<string, Target | undefined>();
type EditorCompletion = { text: string; insertText: string; description: string; isSnippet: boolean; isKeyword?: boolean };
type XmlCompletion = {
  start: number;
  end: number;
  language: "xml" | "sql" | "javascript" | "css";
  suggestions: EditorCompletion[];
};

async function cancellableCompletion<T>(method: string, payload: unknown, token: monaco.CancellationToken) {
  if (token.isCancellationRequested) return null;
  const pending = operation<T>(method, payload, 8000);
  const cancellation = token.onCancellationRequested(() => void pending.cancel().catch(() => {}));
  return await pending.promise.catch(() => null).finally(() => cancellation.dispose());
}

async function xmlCompletion(model: monaco.editor.ITextModel, position: monaco.Position, token: monaco.CancellationToken, inline = false) {
  if (model.getValueLength() > 1_000_000) return;
  const key = model.uri.toString();
  const target = targetByModel.get(key)?.id;
  const path = modelSources.get(key)?.path;
  const version = model.getVersionId();
  const offset = model.getOffsetAt(position);
  const result = await cancellableCompletion<XmlCompletion | null>("xml.complete", {
    text: model.getValue(), offset, path, buffers: xmlIncludeBuffers(), inline, targetId: inline ? undefined : target,
  }, token);
  if (!result || token.isCancellationRequested || model.isDisposed() || version !== model.getVersionId() ||
    target !== targetByModel.get(key)?.id || path !== modelSources.get(key)?.path) return;
  if (result.start < 0 || result.start > offset || result.end < offset || result.end > model.getValueLength()) return;
  return result;
}

monaco.languages.registerCompletionItemProvider(xmlLanguage, {
  triggerCharacters: ["<", "/", ".", "'", '"', "@", "#"],
  async provideCompletionItems(model, position, _, token) {
    const result = await xmlCompletion(model, position, token);
    if (!result) return;
    const { start, end } = result;
    const first = model.getPositionAt(start);
    const last = model.getPositionAt(end);
    if (first.lineNumber !== last.lineNumber) return;
    const range = new monaco.Range(first.lineNumber, first.column, last.lineNumber, last.column);
    return { suggestions: result.suggestions.map((hint, index) => ({
      label: hint.text,
      sortText: String(index).padStart(4, "0"),
      detail: hint.description,
      insertText: hint.isSnippet ? fastEditorSnippet(hint.insertText) : hint.insertText,
      insertTextRules: hint.isSnippet ? monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet : undefined,
      kind: hint.isSnippet ? monaco.languages.CompletionItemKind.Snippet
        : hint.text.startsWith("@@") ? monaco.languages.CompletionItemKind.Variable : monaco.languages.CompletionItemKind.Field,
      range,
    })) };
  },
});

function fastEditorSnippet(body: string) {
  let nextTabStop = 0;
  const escape = (text: string) => text.replace(/[\\$}]/g, "\\$&");
  return body.replace(/\{\{(?:[-|]|\d+)?(?:-([^{}]*))?\}\}|[\\$}]/g, (match, label) =>
    match.length === 1 ? escape(match) : "${" + ++nextTabStop + ":" + escape(label ?? "") + "}");
}
monaco.languages.registerCompletionItemProvider("sql", {
  triggerCharacters: [".", "/", "@", "#"],
  provideCompletionItems: async (model, position, _, token) => {
    const beforeLine = model.getLineContent(position.lineNumber).slice(0, position.column - 1);
    const quickKey = beforeLine.match(/(?:^|[\s(,;])(?<key>\/[^\s(,;]*)$/u)?.groups?.key;
    if (quickKey) {
      const startColumn = position.column - quickKey.length;
      const search = quickKey.toLowerCase();
      return {
        suggestions: userSqlSnippets
          .filter((snippet) => snippet.key.toLowerCase().startsWith(search))
          .map((snippet, index) => ({
            label: snippet.key,
            filterText: snippet.key,
            sortText: String(index).padStart(4, "0"),
            insertText: userSqlSnippet(snippet),
            insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            detail: snippet.description || snippet.category || "Snippet người dùng",
            documentation: { value: `**${snippet.key}**\n\n${snippet.body}` },
            kind: monaco.languages.CompletionItemKind.Snippet,
            range: {
              startLineNumber: position.lineNumber,
              endLineNumber: position.lineNumber,
              startColumn,
              endColumn: position.column,
            },
          })),
      };
    }
    const target = targetByModel.get(model.uri.toString());
    const version = model.getVersionId();
    const word = model.getWordUntilPosition(position);
    const localPrefix = beforeLine.match(/(?<![\p{L}\p{N}_@$#])(?:@{1,2}|#{1,2})[\p{L}\p{N}_$]*$/u)?.[0];
    const localSuffix = localPrefix
      ? model.getLineContent(position.lineNumber).slice(position.column - 1).match(/^[\p{L}\p{N}_$]*/u)?.[0] ?? ""
      : "";
    const range = {
      startLineNumber: position.lineNumber,
      endLineNumber: position.lineNumber,
      startColumn: localPrefix ? position.column - localPrefix.length : word.startColumn,
      endColumn: localPrefix ? position.column + localSuffix.length : word.endColumn,
    };
    try {
      const values = await request<EditorCompletion[]>("sql.complete", {
        targetId: localPrefix ? undefined : target?.id,
        text: model.getValue(),
        beforeCaret: model.getValueInRange({
          startLineNumber: 1,
          startColumn: 1,
          endLineNumber: position.lineNumber,
          endColumn: position.column,
        }),
      });
      if (
        token.isCancellationRequested ||
        model.isDisposed() ||
        version !== model.getVersionId() ||
        targetByModel.get(model.uri.toString())?.id !== target?.id
      )
        return { suggestions: [] };
      return {
        suggestions: values.map((x) => ({
          label: x.text,
          insertText: x.isSnippet ? sqlSnippet(x.insertText) : x.insertText,
          insertTextRules: x.isSnippet
            ? monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet
            : undefined,
          detail: x.description,
          kind: x.isSnippet
            ? monaco.languages.CompletionItemKind.Snippet
            : monaco.languages.CompletionItemKind.Field,
          range,
        })),
      };
    } catch {
      return { suggestions: [] };
    }
  },
});

function sqlCodeAtCaret(beforeCaret: string) {
  let quote = "", lineComment = false, blockComments = 0;
  for (const [delimiter] of beforeCaret.matchAll(/--|\/\*|\*\/|''|""|\]\]|['"\[\]\r\n]/g)) {
    if (lineComment) {
      if (delimiter === "\r" || delimiter === "\n") lineComment = false;
    } else if (blockComments > 0) {
      if (delimiter === "/*") blockComments++;
      if (delimiter === "*/") blockComments--;
    } else if (quote) {
      if (delimiter === quote) quote = "";
    } else if (delimiter === "--") lineComment = true;
    else if (delimiter === "/*") blockComments++;
    else if (delimiter === "'" || delimiter === '"') quote = delimiter;
    else if (delimiter === "[") quote = "]";
  }
  return !quote && !lineComment && blockComments === 0;
}

for (const id of [xmlLanguage, "sql"]) {
  monaco.languages.registerInlineCompletionsProvider(id, {
    async provideInlineCompletions(model, position, context, token) {
      const none = { items: [] };
      if (context.selectedSuggestionInfo || token.isCancellationRequested || model.getValueLength() > 1_000_000) return none;
      const offset = model.getOffsetAt(position);
      const line = model.getLineContent(position.lineNumber);
      const before = line.slice(0, position.column - 1);
      const after = line.slice(position.column - 1);
      if (!/[\p{L}\p{N}_$]{2}$/u.test(before) || /^[\p{L}\p{N}_@$#]/u.test(after)) return none;

      let start: number;
      let suggestions: EditorCompletion[];
      let sql = id === "sql";
      let existingTagEnd = false;
      if (id === xmlLanguage) {
        const result = await xmlCompletion(model, position, token, true);
        if (!result || (result.language !== "xml" && result.language !== "sql")) return none;
        existingTagEnd = result.language === "xml" && result.end === offset + 1 && after.startsWith(">");
        if (result.end !== offset && !existingTagEnd) return none;
        ({ start, suggestions } = result);
        sql = result.language === "sql";
      } else {
        const prefix = before.match(/(?:@{1,2}|#{1,2})?[\p{L}\p{N}_$]+$/u)?.[0];
        const text = model.getValue();
        const beforeCaret = text.slice(0, offset);
        if (!prefix || !sqlCodeAtCaret(beforeCaret)) return none;
        start = offset - prefix.length;
        const version = model.getVersionId();
        const values = await cancellableCompletion<EditorCompletion[]>("sql.complete", { text, beforeCaret, prefix, inline: true }, token);
        if (!values || token.isCancellationRequested || model.isDisposed() || version !== model.getVersionId()) return none;
        suggestions = values;
      }

      const first = model.getPositionAt(start);
      if (first.lineNumber !== position.lineNumber || first.column === position.column) return none;
      const prefix = before.slice(first.column - 1);
      if (existingTagEnd && !prefix.startsWith("<")) return none;
      const range = monaco.Range.fromPositions(first, position);
      const completions = new Set<string>();
      for (const suggestion of suggestions) {
        let completion = suggestion.isSnippet
          ? (!sql && prefix.startsWith("<") ? suggestion.insertText.match(/^<[\p{L}_][\p{L}\p{N}_.:-]*(?=[\s/>])/u)?.[0] : undefined)
          : suggestion.insertText;
        if (existingTagEnd && completion?.includes(">")) {
          if (!/^<\/?[\p{L}_][\p{L}\p{N}_.:-]*>$/u.test(completion)) continue;
          completion = completion.slice(0, -1);
        }
        if (!completion || completion.length <= prefix.length || /[\r\n]/.test(completion)) continue;
        if (sql && suggestion.isKeyword && completion.toLowerCase().startsWith(prefix.toLowerCase())) {
          const suffix = completion.slice(prefix.length);
          const lowerCase = /[a-z]$/.test(prefix);
          completions.add(prefix + (lowerCase ? suffix.toLowerCase() : suffix.toUpperCase()));
        } else if (completion.startsWith(prefix)) {
          completions.add(completion);
        }
      }
      return { items: [...completions].map((insertText) => ({ range, insertText })) };
    },
    freeInlineCompletions() {},
  });
}

function sqlSnippet(body: string) {
  let n = 0;
  const escapeLiteral = (text: string) => text.replace(/[\\$}]/g, character => "\\" + character);
  return body.replace(/\{\{(?:[-|]|\d+)(?:-([^}]*))?\}\}|[\\$}]/g, (match, label) =>
    match.length === 1 ? escapeLiteral(match) : "${" + ++n + ":" + escapeLiteral(label ?? "") + "}");
}
function userSqlSnippet(snippet: Snippet) {
  const position = Math.max(0, Math.min(snippet.position, snippet.body.length));
  const marker = "\u0000LSCODE_CURSOR\u0000";
  return sqlSnippet(snippet.body.slice(0, position) + marker + snippet.body.slice(position))
    .replace(marker, "$0");
}
for (const lang of ["javascript", "html"])
  monaco.languages.registerCompletionItemProvider(lang, {
    triggerCharacters: [".", "'", '"'],
    provideCompletionItems: async (model, position, _, token) => {
      const word = model.getWordUntilPosition(position);
      const range = {
        startLineNumber: position.lineNumber,
        endLineNumber: position.lineNumber,
        startColumn: word.startColumn,
        endColumn: word.endColumn,
      };
      try {
        const values = await request<
          { text: string; insertText: string; description: string; isSnippet: boolean }[]
        >("javascript.complete", {
          language: lang,
          text: model.getValue(),
          beforeCaret: model.getValueInRange({
            startLineNumber: 1,
            startColumn: 1,
            endLineNumber: position.lineNumber,
            endColumn: position.column,
          }),
        });
        if (token.isCancellationRequested) return { suggestions: [] };
        return {
          suggestions: values.map((x) => ({
            label: x.text,
            insertText: x.insertText,
            detail: x.description,
            kind: x.isSnippet ? monaco.languages.CompletionItemKind.Snippet : monaco.languages.CompletionItemKind.Field,
            range,
          })),
        };
      } catch {
        return { suggestions: [] };
      }
    },
  });
type ActiveViewWidthField = { start: number; length: number };
const activeViewWidthPopups = new Map<string, Map<number, ActiveViewWidthField>>();
let viewWidthPopupOwner = 0;
const setViewWidthPopup = (uri: string, owner: number, field: ActiveViewWidthField) => {
  const fields = activeViewWidthPopups.get(uri) ?? new Map<number, ActiveViewWidthField>();
  fields.set(owner, field);
  activeViewWidthPopups.set(uri, fields);
};
const releaseViewWidthPopup = (uri: string, owner: number) => {
  const fields = activeViewWidthPopups.get(uri);
  if (!fields) return;
  fields.delete(owner);
  if (!fields.size) activeViewWidthPopups.delete(uri);
};
const hasViewWidthPopupAt = (uri: string, offset: number) => {
  const fields = activeViewWidthPopups.get(uri);
  if (!fields) return false;
  for (const field of fields.values())
    if (offset >= field.start && offset <= field.start + field.length) return true;
  return false;
};
monaco.languages.registerHoverProvider(xmlLanguage, {
  async provideHover(model, position, token) {
    const uri = model.uri.toString(),
      offset = model.getOffsetAt(position);
    if (hasViewWidthPopupAt(uri, offset)) return null;
    const hint = await request<ViewWidthHint | null>("xml.viewWidth", {
      text: model.getValue(),
      offset,
    }).catch(() => null);
    if (!hint || token.isCancellationRequested || model.isDisposed() || hasViewWidthPopupAt(uri, offset))
      return null;
    return {
      contents: [
        {
          value:
            hint.field +
            " · **" +
            hint.width +
            " px** · `" +
            formatViewWidths(hint) +
            "`",
        },
      ],
    };
  },
});
export { monaco };

export function applyEditorTheme(theme: string) {
  const christmas = theme === "Christmas";
  const base = theme === "High Contrast" ? "hc-black" : theme === "Dark" ? "vs-dark" : "vs";
  const editorTheme = christmas ? "lscode-christmas" : "lscode-" + base;
  monaco.editor.defineTheme(editorTheme, {
    base, inherit: true,
    rules: [{ token: "delimiter.cdata.xml", foreground: base === "vs" ? "18683C" : base === "hc-black" ? "BFFF00" : "63D990", fontStyle: "bold" }],
    colors: {
      "editorGhostText.foreground": base === "vs" ? "#707070" : base === "hc-black" ? "#A7A7A7" : "#A3A5AC",
      ...(christmas ? {
        "editor.background": "#f4fbff",
        "editor.lineHighlightBackground": "#e2f4ff",
        "editor.lineHighlightBorder": "#c5e2f4",
      } : {}),
    },
  });
  monaco.editor.setTheme(editorTheme);
}

export type EditorHandle = monaco.editor.IStandaloneCodeEditor;
export function CodeEditor({
  document,
  theme,
  target,
  fontSize = 14,
  mouseWheelScrollSensitivity = 1,
  onChange,
  onMount,
  onCursor,
  onRoutineClick,
  readOnly = false,
  onDiagnostics,
  viewId = "primary",
}: {
  document: DocumentInfo;
  theme: string;
  fontSize?: number;
  mouseWheelScrollSensitivity?: number;
  target?: Target;
  readOnly?: boolean;
  onDiagnostics?: (
    diagnostics: EditorDiagnostic[],
  ) => void;
  viewId?: string;
  onChange: () => void;
  onMount: (e: EditorHandle) => void;
  onCursor: (s: string) => void;
  onRoutineClick?: (name: string, line: number, editor: EditorHandle) => void;
}) {
  const host = useRef<HTMLDivElement>(null),
    instance = useRef<EditorHandle>();
  const callbacks = useRef({ onChange, onMount, onCursor, onDiagnostics, onRoutineClick });
  callbacks.current = { onChange, onMount, onCursor, onDiagnostics, onRoutineClick };
  useEffect(() => {
    const editor = monaco.editor.create(host.current!, {
      readOnly,
      automaticLayout: true,
      fontFamily: "Cascadia Code, Consolas, monospace",
      fontSize,
      lineHeight: Math.round(fontSize * 23 / 14),
      padding: { top: 18 },
      minimap: { enabled: false },
      scrollBeyondLastLine: false,
      smoothScrolling: true,
      mouseWheelZoom: true,
      mouseWheelScrollSensitivity,
      renderLineHighlight: "gutter",
      // Monaco 0.52 word-highlighter leaves a rejected Delayer on model disposal.
      // Keep textual selection highlighting while independent panes switch models.
      occurrencesHighlight: "off",
      selectionHighlight: true,
      tabSize: 4,
      wordWrap: "off",
      fixedOverflowWidgets: true,
      accessibilitySupport: "auto",
    });
    instance.current = editor;
    const widthHintNode = globalThis.document.createElement("div");
    widthHintNode.className = "xml-view-width-popup";
    widthHintNode.setAttribute("role", "status");
    const widthHintOwner = ++viewWidthPopupOwner;
    let widthHintPosition: monaco.Position | undefined;
    let widthHintModelUri = "";
    const widthHintWidget: monaco.editor.IContentWidget = {
      getId: () => "lscode.xml.view-width",
      getDomNode: () => widthHintNode,
      getPosition: () => widthHintPosition ? {
        position: widthHintPosition,
        preference: [monaco.editor.ContentWidgetPositionPreference.ABOVE, monaco.editor.ContentWidgetPositionPreference.BELOW],
      } : null,
    };
    const widthHintDecoration = editor.createDecorationsCollection();
    editor.addContentWidget(widthHintWidget);
    const clearWidthHint = () => {
      if (widthHintModelUri) releaseViewWidthPopup(widthHintModelUri, widthHintOwner);
      widthHintModelUri = "";
      widthHintPosition = undefined;
      widthHintDecoration.clear();
      editor.layoutContentWidget(widthHintWidget);
    };
    const change = editor.onDidChangeModelContent(() => {
      clearWidthHint();
      callbacks.current.onChange();
    });
    let hintGeneration = 0;
    const cursor = editor.onDidChangeCursorPosition(async (e) => {
      const generation = ++hintGeneration,
        model = editor.getModel(),
        basic = `Dòng ${e.position.lineNumber}, cột ${e.position.column}`;
      callbacks.current.onCursor(basic);
      if (model?.getLanguageId() !== xmlLanguage) { clearWidthHint(); return; }
      const hint = await request<ViewWidthHint | null>("xml.viewWidth", {
        text: model.getValue(),
        offset: model.getOffsetAt(e.position),
      }).catch(() => null);
      if (generation !== hintGeneration) return;
      if (!hint) { clearWidthHint(); return; }
      const maskStart = model.getPositionAt(hint.maskStart);
      const maskEnd = model.getPositionAt(hint.maskStart + hint.maskLength);
      widthHintDecoration.set([{
        range: monaco.Range.fromPositions(maskStart, maskEnd),
        options: { inlineClassName: "xml-view-width-mask" },
      }]);
      const modelUri = model.uri.toString();
      if (widthHintModelUri && widthHintModelUri !== modelUri)
        releaseViewWidthPopup(widthHintModelUri, widthHintOwner);
      widthHintModelUri = modelUri;
      setViewWidthPopup(modelUri, widthHintOwner, { start: hint.fieldStart, length: hint.fieldLength });
      void editor.getAction("editor.action.hideHover")?.run();
      const widthLayout = formatViewWidths(hint);
      widthHintNode.textContent = `${hint.field} = ${hint.width} px · ${widthLayout}`;
      widthHintPosition = e.position;
      editor.layoutContentWidget(widthHintWidget);
      if (generation === hintGeneration)
        callbacks.current.onCursor(
          basic +
            " · " +
            hint.field +
            " = " +
            hint.width +
            " px · " +
            widthLayout,
        );
    });
    const focus = editor.onDidFocusEditorText(() =>
      callbacks.current.onMount(editor),
    );
    const modelChange = editor.onDidChangeModel(clearWidthHint);
    const markers = monaco.editor.onDidChangeMarkers((uris) => {
      const model = editor.getModel();
      if (model && uris.some((uri) => uri.toString() === model.uri.toString()))
        callbacks.current.onDiagnostics?.(
          monaco.editor.getModelMarkers({ resource: model.uri }).map(toDiagnostic),
        );
    });
    const routineDecoration = editor.createDecorationsCollection();
    let hoveredTarget: monaco.editor.IMouseTarget | undefined;
    let paintedRoutine = "";
    const routineAt = (target: monaco.editor.IMouseTarget) => {
      if (target.type !== monaco.editor.MouseTargetType.CONTENT_TEXT) return;
      const position = target.position;
      const model = editor.getModel();
      if (!position || !model || !callbacks.current.onRoutineClick || !["sql", xmlLanguage].includes(model.getLanguageId())) return;
      const line = model.getLineContent(position.lineNumber);
      const identifiers = line.matchAll(/(?:\[[^\]\r\n]+\]|[\p{L}_#$][\p{L}\p{N}_#$]*)(?:\s*\.\s*(?:\[[^\]\r\n]+\]|[\p{L}_#$][\p{L}\p{N}_#$]*)){0,2}/gu);
      for (const match of identifiers) {
        const start = match.index ?? 0;
        if (position.column - 1 < start || position.column - 1 >= start + match[0].length) continue;
        const before = line.slice(0, start);
        const after = line.slice(start + match[0].length);
        const callable = !/^\s*--/.test(line) && (
          /^\s*\(/.test(after) ||
          model.getLanguageId() === "sql" && /\b(?:from|join|into|update|table)\s+$/i.test(before) ||
          /\b(?:exec(?:ute)?\s+(?:@\w+\s*=\s*)?|function\s+|proc(?:edure)?\s+)$/i.test(before)
        );
        return {
          name: match[0], callable,
          range: new monaco.Range(position.lineNumber, start + 1, position.lineNumber, start + match[0].length + 1),
        };
      }
    };
    const paintRoutineLink = (event: Pick<KeyboardEvent, "ctrlKey" | "altKey" | "shiftKey">) => {
      const hit = hoveredTarget && event.ctrlKey && !event.altKey && !event.shiftKey ? routineAt(hoveredTarget) : undefined;
      const model = editor.getModel();
      if (!hit?.callable || !model) {
        paintedRoutine = "";
        routineDecoration.clear();
        return;
      }
      const key = model.getVersionId() + ":" + hit.range.toString();
      if (paintedRoutine === key) return;
      paintedRoutine = key;
      routineDecoration.set([{ range: hit.range, options: { inlineClassName: "editor-routine-link" } }]);
    };
    const clearRoutineLink = () => {
      hoveredTarget = undefined;
      paintedRoutine = "";
      routineDecoration.clear();
    };
    const routineMove = editor.onMouseMove(event => {
      hoveredTarget = event.target;
      paintRoutineLink(event.event);
    });
    const routineLeave = editor.onMouseLeave(clearRoutineLink);
    const routineModel = editor.onDidChangeModel(clearRoutineLink);
    window.addEventListener("keydown", paintRoutineLink);
    window.addEventListener("keyup", paintRoutineLink);
    window.addEventListener("blur", clearRoutineLink);
    const routineClick = editor.onMouseDown(event => {
      if (!event.event.leftButton || !event.event.ctrlKey || event.event.altKey || event.event.shiftKey) return;
      const hit = routineAt(event.target);
      if (!hit) return;
      event.event.preventDefault();
      callbacks.current.onRoutineClick?.(hit.name, hit.range.startLineNumber, editor);
    });
    const keys = editor.onKeyDown((e) => {
      if (e.keyCode !== monaco.KeyCode.Tab || e.altKey || e.ctrlKey || e.metaKey) return;
      // Monaco accepts visible suggestions before the ERP placeholder navigation.
      if (!e.shiftKey && (editor.getAction("editor.action.inlineSuggest.hide")?.isSupported() ||
        editor.getDomNode()?.querySelector(".suggest-widget.visible, .suggest-widget .monaco-list-row.focused"))) return;
      const model = editor.getModel(),
        selection = editor.getSelection();
      if (!model || !selection) return;
      const matches = model.findMatches(
        "\\{\\{[^{}]*\\}\\}",
        false,
        true,
        false,
        null,
        true,
      );
      if (!matches.length) return;
      const caret = selection.getStartPosition();
      const next = e.shiftKey
        ? ([...matches]
            .reverse()
            .find((m) => m.range.getStartPosition().isBefore(caret)) ??
          matches.at(-1)!)
        : (matches.find((m) => caret.isBefore(m.range.getStartPosition())) ??
          matches[0]);
      e.preventDefault();
      e.stopPropagation();
      editor.setSelection(next.range);
      editor.revealRangeInCenterIfOutsideViewport(next.range);
    });
    return () => {
      change.dispose();
      cursor.dispose();
      focus.dispose();
      modelChange.dispose();
      markers.dispose();
      keys.dispose();
      routineClick.dispose();
      routineMove.dispose();
      routineLeave.dispose();
      routineModel.dispose();
      routineDecoration.clear();
      window.removeEventListener("keydown", paintRoutineLink);
      window.removeEventListener("keyup", paintRoutineLink);
      window.removeEventListener("blur", clearRoutineLink);
      clearWidthHint();
      editor.removeContentWidget(widthHintWidget);
      const model = editor.getModel(),
        state = editor.saveViewState();
      if (model && state)
        viewStates.set(model.uri.toString() + "|" + viewId, state);
      editor.dispose();
    };
  }, []);
  useEffect(() => {
    const model = modelFor(document);
    const id = editorLanguage(document.name);
    const ghostText = id === xmlLanguage || id === "sql";
    instance.current!.updateOptions({
      inlineSuggest: { suppressSuggestions: ghostText },
      // Give the local inline provider time to answer before the popup fallback.
      quickSuggestionsDelay: ghostText ? 550 : 10,
      quickSuggestions: { other: true, comments: false, strings: id === xmlLanguage },
    });
    targetByModel.set(model.uri.toString(), target);
    const previous = instance.current!.getModel(),
      previousState = instance.current!.saveViewState();
    if (previous && previousState)
      viewStates.set(previous.uri.toString() + "|" + viewId, previousState);
    instance.current!.setModel(model);
    const restored = viewStates.get(model.uri.toString() + "|" + viewId);
    if (restored) instance.current!.restoreViewState(restored);
    callbacks.current.onDiagnostics?.(
      monaco.editor.getModelMarkers({ resource: model.uri }).map(toDiagnostic),
    );
    monaco.editor.setModelLanguage(model, id);
    if (previous !== model) modelSources.get(model.uri.toString())?.validate();
    callbacks.current.onMount(instance.current!);
  }, [document.id, document.name, document.path, target?.id]);
  useEffect(() => {
    instance.current?.updateOptions({ fontSize, lineHeight: Math.round(fontSize * 23 / 14) });
  }, [fontSize]);
  useEffect(() => {
    instance.current?.updateOptions({ mouseWheelScrollSensitivity });
  }, [mouseWheelScrollSensitivity]);
  useEffect(() => applyEditorTheme(theme), [theme]);
  return (
    <div ref={host} className="code-editor" aria-label="Trình soạn thảo mã" />
  );
}
