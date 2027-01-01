export interface EditorAdapter {
    getValue(): string;
    setValue(value: string): void;
    focus(): void;
    destroy(): void;
    readonly kind: 'codemirror' | 'textarea';
}

export function createEditor(
    container: HTMLElement,
    loadCodeMirror = () => import('./codemirror-editor')
): EditorAdapter {
    const textarea = container.querySelector<HTMLTextAreaElement>('[data-playground-editor]');
    if (!textarea)
        throw new Error('The playground fallback editor is missing.');

    let enhanced: EditorAdapter | undefined;
    let destroyed = false;
    container.dataset.editorKind = 'textarea';
    void loadCodeMirror().then(({ createCodeMirrorEditor }) => {
        if (destroyed || !container.contains(textarea)) return;
        // Read the live value and selection, including edits made during the download.
        enhanced = createCodeMirrorEditor(container, textarea);
        container.dataset.editorKind = enhanced.kind;
    }).catch(error => {
        console.warn('CodeMirror was unavailable. The textarea remains active.', error);
    });

    return {
        get kind() { return enhanced?.kind ?? 'textarea'; },
        getValue: () => enhanced?.getValue() ?? textarea.value,
        setValue(value) {
            if (enhanced) enhanced.setValue(value);
            else textarea.value = value;
        },
        focus: () => (enhanced ?? textarea).focus(),
        destroy() {
            destroyed = true;
            enhanced?.destroy();
            enhanced = undefined;
            container.dataset.editorKind = 'textarea';
        }
    };
}
