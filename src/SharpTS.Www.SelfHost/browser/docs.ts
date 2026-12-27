import Prism from 'prismjs';
import 'prismjs/components/prism-typescript';
import 'prismjs/components/prism-jsx';
import 'prismjs/components/prism-tsx';
import { initializeCopyButtons, initializeNavigation } from './navigation-copy';

export interface ApiSearchSymbol {
    id: string;
    name: string;
    aliases: string[];
    category: string;
    summary: string;
    kind: string;
    route: string;
}

function isSearchSymbol(value: unknown): value is ApiSearchSymbol {
    const item = value as Partial<ApiSearchSymbol> | null;
    return typeof item?.id === 'string' && typeof item.name === 'string' &&
        typeof item.category === 'string' && typeof item.summary === 'string' &&
        typeof item.kind === 'string' && typeof item.route === 'string' &&
        item.route.startsWith('/docs/api/') && Array.isArray(item.aliases) &&
        item.aliases.every(alias => typeof alias === 'string');
}

function matchScore(symbol: ApiSearchSymbol, query: string): number | null {
    const name = symbol.name.toLocaleLowerCase();
    if (name === query) return 0;
    if (name.startsWith(query)) return 10;
    if (name.includes(query)) return 20;
    for (const aliasValue of symbol.aliases) {
        const alias = aliasValue.toLocaleLowerCase();
        if (alias === query) return 30;
        if (alias.startsWith(query)) return 40;
        if (alias.includes(query)) return 50;
    }
    if (symbol.category.toLocaleLowerCase().includes(query)) return 60;
    if (symbol.summary.toLocaleLowerCase().includes(query)) return 70;
    return null;
}

export function rankApiSearchResults(symbols: ApiSearchSymbol[], value: string): ApiSearchSymbol[] {
    const query = value.trim().toLocaleLowerCase();
    if (!query) return [];
    const matches: { symbol: ApiSearchSymbol; score: number }[] = [];
    for (const symbol of symbols) {
        const score = matchScore(symbol, query);
        if (score !== null) matches.push({ symbol, score });
    }
    matches.sort((left, right) => left.score - right.score || left.symbol.name.localeCompare(right.symbol.name));
    return matches.slice(0, 10).map(match => match.symbol);
}

export function initializeApiSearch(doc: Document = document, win: Window = window): void {
    const root = doc.querySelector<HTMLElement>('[data-api-search]');
    const input = root?.querySelector<HTMLInputElement>('[data-api-search-input]');
    const list = root?.querySelector<HTMLUListElement>('[data-api-search-results]');
    const status = root?.querySelector<HTMLElement>('[data-api-search-status]');
    const source = root?.dataset.searchUrl;
    if (!root || !input || !list || !status || !source) return;

    let symbols: ApiSearchSymbol[] | null = null;
    let loading = false;
    let searching = false;
    let results: ApiSearchSymbol[] = [];
    let active = -1;

    const setActive = (index: number): void => {
        active = index;
        const options = list.querySelectorAll<HTMLElement>('[role="option"]');
        options.forEach((option, optionIndex) => {
            option.setAttribute('aria-selected', String(optionIndex === active));
        });
        if (active >= 0 && active < options.length) {
            input.setAttribute('aria-activedescendant', options[active].id);
            if (typeof options[active].scrollIntoView === 'function')
                options[active].scrollIntoView({ block: 'nearest' });
        } else input.removeAttribute('aria-activedescendant');
    };

    const close = (): void => {
        searching = false;
        results = [];
        status.textContent = '';
        list.hidden = true;
        input.setAttribute('aria-expanded', 'false');
        setActive(-1);
    };

    const render = (index: ApiSearchSymbol[]): void => {
        list.replaceChildren();
        results = rankApiSearchResults(index, input.value);
        setActive(-1);
        if (!input.value.trim()) {
            close();
            return;
        }
        if (!results.length) {
            const empty = doc.createElement('li');
            empty.className = 'api-search__empty';
            empty.setAttribute('role', 'option');
            empty.setAttribute('aria-disabled', 'true');
            empty.textContent = 'No API symbols match your search.';
            list.appendChild(empty);
            status.textContent = 'No API symbols found.';
        } else {
            results.forEach((symbol, index) => {
                const item = doc.createElement('li');
                item.id = `api-search-option-${index}`;
                item.setAttribute('role', 'option');
                item.setAttribute('aria-selected', 'false');
                const link = doc.createElement('a');
                link.href = symbol.route;
                const name = doc.createElement('code');
                name.textContent = symbol.name;
                const metadata = doc.createElement('span');
                metadata.textContent = `${symbol.kind} · ${symbol.category}`;
                link.append(name, metadata);
                item.appendChild(link);
                list.appendChild(item);
            });
            status.textContent = `${results.length} API result${results.length === 1 ? '' : 's'}.`;
        }
        list.hidden = false;
        input.setAttribute('aria-expanded', 'true');
    };

    const search = async (): Promise<void> => {
        searching = true;
        if (loading) return;
        if (!symbols) {
            status.textContent = 'Loading API index…';
            loading = true;
            try {
                const response = await win.fetch(source);
                const payload = response.ok ? await response.json() : null;
                if (!Array.isArray(payload?.symbols) || !payload.symbols.every(isSearchSymbol))
                    throw new Error('API search index is unavailable or malformed.');
                symbols = payload.symbols as ApiSearchSymbol[];
            } catch {
                if (searching) {
                    close();
                    status.textContent = 'API search is temporarily unavailable. Press Enter to retry.';
                }
                return;
            } finally {
                loading = false;
            }
        }
        // An outstanding request may finish after Escape or an outside click.
        if (searching) render(symbols);
    };

    input.addEventListener('focus', () => { void search(); });
    input.addEventListener('input', () => { void search(); });
    input.addEventListener('keydown', event => {
        if (event.key === 'Escape') {
            event.preventDefault();
            close();
            return;
        }
        if (event.key === 'Enter' && !symbols) {
            event.preventDefault();
            void search();
            return;
        }
        if (!results.length || (event.key !== 'ArrowDown' && event.key !== 'ArrowUp' && event.key !== 'Enter')) return;
        if (event.key === 'Enter') {
            if (active >= 0) {
                event.preventDefault();
                win.location.assign(results[active].route);
            }
            return;
        }
        event.preventDefault();
        const delta = event.key === 'ArrowDown' ? 1 : -1;
        const next = active < 0 ? (delta > 0 ? 0 : results.length - 1) :
            (active + delta + results.length) % results.length;
        setActive(next);
    });
    doc.addEventListener('click', event => {
        if (!root.contains(event.target as Node)) close();
    });
}

export function initializeDocs(doc: Document = document, win: Window = window): void {
    initializeNavigation(doc, win);
    initializeCopyButtons(doc, win);
    initializeApiSearch(doc, win);
    Prism.highlightAllUnder(doc.body);
}
