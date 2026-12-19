import { useLayoutEffect, useRef } from 'react'
import { EditorState } from '@codemirror/state'
import { EditorView, keymap, lineNumbers, highlightActiveLine } from '@codemirror/view'
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands'
import { cpp } from '@codemirror/lang-cpp'
import { HighlightStyle, syntaxHighlighting, bracketMatching } from '@codemirror/language'
import { tags } from '@lezer/highlight'

const colors = HighlightStyle.define([
  { tag: [tags.keyword, tags.controlKeyword], color: '#ff957d' },
  { tag: [tags.typeName, tags.standard(tags.typeName), tags.namespace], color: '#76dfcf' },
  { tag: [tags.number, tags.bool], color: '#ffc87d' },
  { tag: [tags.string], color: '#abdd99' },
  { tag: tags.comment, color: '#9aaac2', fontStyle: 'italic' },
  { tag: [tags.function(tags.variableName), tags.propertyName], color: '#a8c9ff' },
  { tag: [tags.operator], color: '#c8afff' },
])

export function Editor({
  code,
  onEdit,
  label,
}: {
  code: string
  onEdit?: (code: string) => void
  label?: string
}) {
  const container = useRef<HTMLDivElement>(null)
  const editor = useRef<EditorView>(null)
  const edit = useRef(onEdit)
  edit.current = onEdit
  useLayoutEffect(() => {
    const view = new EditorView({
      parent: container.current!,
      doc: code,
      extensions: [
        cpp(),
        lineNumbers(),
        bracketMatching(),
        syntaxHighlighting(colors),
        EditorView.lineWrapping,
        EditorView.contentAttributes.of({
          'aria-label': label ?? (onEdit ? 'C++17 source code' : 'Example solution'),
          spellcheck: 'false',
        }),
        EditorView.theme({}, { dark: true }),
        onEdit
          ? [history(), highlightActiveLine(), keymap.of([...defaultKeymap, ...historyKeymap])]
          : [
              EditorState.readOnly.of(true),
              EditorView.editable.of(false),
              EditorView.contentAttributes.of({ tabindex: '0' }),
            ],
        EditorView.updateListener.of((update) => {
          if (update.docChanged) edit.current?.(update.state.doc.toString())
        }),
      ],
    })
    editor.current = view
    return () => view.destroy()
  }, [])
  useLayoutEffect(() => {
    const view = editor.current!
    if (view.state.doc.toString() !== code)
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: code } })
  }, [code])
  return <div className="editor" ref={container} />
}
