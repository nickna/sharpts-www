import { initializeInteractions } from './interactions';
import { initializePlayground, type PlaygroundDependencies } from './playground';

export function initializeSite(
    doc: Document = document,
    win: Window = window,
    playgroundDependencies: PlaygroundDependencies = {}
): void {
    win.requestAnimationFrame(() => win.requestAnimationFrame(() => {
        doc.documentElement.classList.remove('preload');
    }));

    // Use the built-in textarea immediately. The editor upgrade and preset
    // request run independently of each other and of the rest of the page.
    const playground = doc.querySelector<HTMLElement>('[data-playground]');
    if (playground)
        void initializePlayground(playground, playgroundDependencies);

    initializeInteractions(doc, win);
}
