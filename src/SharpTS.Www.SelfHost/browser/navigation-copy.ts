const copiedClass = 'copied';

export function initializeNavigation(doc: Document, win: Window): void {
    const nav = doc.querySelector<HTMLElement>('[data-nav]');
    const links = doc.querySelector<HTMLElement>('[data-nav-links]');
    const toggle = doc.querySelector<HTMLButtonElement>('[data-nav-toggle]');
    if (!nav || !links || !toggle) return;

    nav.classList.add('nav--enhanced');
    const language = links.querySelector<HTMLDetailsElement>('details.lang-selector');
    const setOpen = (open: boolean): void => {
        nav.classList.toggle('nav--menu-open', open);
        links.classList.toggle('nav__links--open', open);
        toggle.classList.toggle('nav__hamburger--open', open);
        toggle.setAttribute('aria-expanded', String(open));
        if (open) links.querySelector<HTMLElement>('a[href]')?.focus({ preventScroll: true });
        else if (language) language.open = false;
    };
    const updateScrollState = (): void => {
        nav.classList.toggle('nav--scrolled', win.scrollY > 20);
    };
    win.addEventListener('scroll', updateScrollState, { passive: true });
    updateScrollState();
    toggle.addEventListener('click', () => {
        setOpen(toggle.getAttribute('aria-expanded') !== 'true');
    });
    links.addEventListener('click', event => {
        if ((event.target as Element | null)?.closest('a')) setOpen(false);
    });
    const dismiss = (event: Event): void => {
        const target = event.target as Node;
        if (language?.open && !language.contains(target)) language.open = false;
        if (!nav.contains(target) && toggle.getAttribute('aria-expanded') === 'true') setOpen(false);
    };
    doc.addEventListener('click', dismiss);
    doc.addEventListener('focusin', dismiss);
    doc.addEventListener('keydown', event => {
        if (event.key !== 'Escape' || event.defaultPrevented) return;
        if (language?.open) {
            event.preventDefault();
            language.open = false;
            language.querySelector('summary')?.focus();
        } else if (toggle.getAttribute('aria-expanded') === 'true') {
            event.preventDefault();
            setOpen(false);
            toggle.focus();
        }
    });
    const logo = nav.querySelector<HTMLAnchorElement>('.nav__logo');
    logo?.addEventListener('click', event => {
        const destination = new URL(logo.href, win.location.href);
        if (destination.pathname !== win.location.pathname || destination.hash) return;
        event.preventDefault();
        win.scrollTo({ top: 0, behavior: 'smooth' });
        setOpen(false);
    });
}

function findCopyText(button: HTMLButtonElement): string | null {
    const installerCommand = button.closest('[data-installer-panel]')?.querySelector('code');
    if (installerCommand) return installerCommand.textContent || '';
    const code = button.closest('.code-block')?.querySelector('code');
    if (code) return code.textContent || '';
    return null;
}

async function writeClipboard(doc: Document, win: Window, value: string): Promise<void> {
    if (win.navigator.clipboard?.writeText) {
        await win.navigator.clipboard.writeText(value);
        return;
    }
    const textarea = doc.createElement('textarea');
    textarea.value = value;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    doc.body.appendChild(textarea);
    textarea.select();
    try {
        if (!doc.execCommand('copy')) throw new Error('Clipboard copy was rejected.');
    } finally {
        textarea.remove();
    }
}

export function initializeCopyButtons(doc: Document, win: Window): void {
    doc.querySelectorAll<HTMLButtonElement>('[data-copy-button]').forEach(button => {
        let resetTimer: number | undefined;
        button.addEventListener('click', async () => {
            const value = findCopyText(button);
            if (value === null) return;
            try { await writeClipboard(doc, win, value); } catch { return; }
            const label = button.querySelector<HTMLElement>('span');
            const original = button.dataset.copyLabel || label?.textContent || '';
            if (label) label.textContent = button.dataset.copiedLabel || original;
            button.classList.add(copiedClass);
            if (resetTimer !== undefined) win.clearTimeout(resetTimer);
            resetTimer = win.setTimeout(() => {
                button.classList.remove(copiedClass);
                if (label) label.textContent = original;
            }, 2000);
        });
    });
}
