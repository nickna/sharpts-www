import { basicSetup } from 'codemirror';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { javascript } from '@codemirror/lang-javascript';
import { color as oneDarkColor, oneDarkHighlightStyle, oneDarkTheme } from '@codemirror/theme-one-dark';
import type { EditorAdapter } from './editor';

const accessibleMuted = '#9aa3b2';
const accessibleCoral = '#ed7a84';
const accessibleOneDarkHighlightStyle = HighlightStyle.define(
    oneDarkHighlightStyle.specs.map((specification) => {
        if (specification.color === oneDarkColor.stone)
            return { ...specification, color: accessibleMuted };
        if (specification.color === oneDarkColor.coral)
            return { ...specification, color: accessibleCoral };
        return specification;
    })
);

export function createCodeMirrorEditor(container: HTMLElement, textarea: HTMLTextAreaElement): EditorAdapter {
    const host = container.ownerDocument.createElement('div');
    const focused = container.ownerDocument.activeElement === textarea;
    const label = textarea.getAttribute('aria-label') || 'TypeScript';
    try {
        host.className = 'playground__codemirror-host';
        container.appendChild(host);
        const state = EditorState.create({
            doc: textarea.value,
            selection: textarea.selectionDirection === 'backward'
                ? { anchor: textarea.selectionEnd, head: textarea.selectionStart }
                : { anchor: textarea.selectionStart, head: textarea.selectionEnd },
            extensions: [
                basicSetup,
                javascript({ typescript: true }),
                oneDarkTheme,
                syntaxHighlighting(accessibleOneDarkHighlightStyle),
                EditorView.contentAttributes.of({ 'aria-label': label }),
                EditorView.theme({
                    '&': { height: '100%', fontSize: '14px' },
                    '.cm-scroller': {
                        overflow: 'auto',
                        fontFamily: "'JetBrains Mono', 'Cascadia Code', 'Fira Code', monospace"
                    },
                    '.cm-content': { padding: '12px 0' },
                    '.cm-gutters': { backgroundColor: '#1e1e2e', border: 'none' }
                })
            ]
        });
        const view = new EditorView({ state, parent: host });
        view.scrollDOM.tabIndex = 0;
        view.scrollDOM.setAttribute('aria-label', label);
        textarea.hidden = true;
        if (focused) view.focus();
        return {
            kind: 'codemirror',
            getValue: () => view.state.doc.toString(),
            setValue: value => view.dispatch({
                changes: { from: 0, to: view.state.doc.length, insert: value }
            }),
            focus: () => view.focus(),
            destroy: () => {
                textarea.value = view.state.doc.toString();
                view.destroy();
                host.remove();
                textarea.hidden = false;
            }
        };
    } catch (error) {
        host.remove();
        textarea.hidden = false;
        throw error;
    }
}
