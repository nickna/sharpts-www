import { describe, expect, it } from 'vitest';
import { apiReferencePages, loadApiReferenceCatalog } from '../../src/SharpTS.Www.SelfHost/api-reference';
import { loadDocumentation } from '../../src/SharpTS.Www.SelfHost/documentation';
import { loadLocale } from '../../src/SharpTS.Www.SelfHost/i18n';
import { loadSitePaths } from '../../src/SharpTS.Www.SelfHost/site-config';
import { escapeHtml } from '../../src/SharpTS.Www.SelfHost/site-html';
import { cultures, type BrowserAssets } from '../../src/SharpTS.Www.SelfHost/site-model';
import { renderApiReferenceDocument } from '../../src/SharpTS.Www.SelfHost/site-renderers';

describe('rendered generics from the pinned @sharpts/gui TypeDoc catalog', () => {
    const paths = loadSitePaths();
    const catalog = loadApiReferenceCatalog(paths.apiCatalog);
    const pages = apiReferencePages(catalog);
    const documentation = loadDocumentation(
        paths.repoRoot,
        paths.docsRoot,
        pages.map((page) => page.route)
    );
    const locale = loadLocale(paths.localeRoot, cultures[0]);
    const assets: BrowserAssets = {
        script: 'site.js',
        style: 'browser.css',
        conformanceScript: 'conformance.js',
        performanceScript: 'performance.js',
        docsScript: 'docs.js',
        siteStyle: 'site.css',
        files: []
    };

    function render(name: string): string {
        const page = pages.find((candidate) => candidate.kind === 'symbol' && candidate.symbol.name === name);
        if (!page) throw new Error(`Missing API symbol ${name}`);
        return renderApiReferenceDocument(locale, page, catalog, documentation, assets);
    }

    it.each([
        ['createSignal', 'createSignal<T>(initial: T): [() => T, SignalSetter<T>]'],
        ['useState', 'useState<T>(initial: T | (() => T)): [T, StateSetter<T>]'],
        ['useReducer', 'useReducer<S, A>(reducer: (state: S, action: A) => S, initial: S): [S, Dispatch<A>]'],
        ['useCallback', 'useCallback<T extends (...args: any[]) => any>(callback: T, deps: readonly unknown[]): T'],
        ['defineCustomControl', 'defineCustomControl<P extends object = {}>(kind: string): CustomControlComponent<P>'],
        ['StateSetter', 'type StateSetter<T> = SignalSetter<T>'],
        ['SignalSetter', 'type SignalSetter<T> = (value: T | ((previous: T) => T)) => void'],
        [
            'CustomControlComponent',
            'type CustomControlComponent<P extends object = {}> = (props: Readonly<P>) => GuiElement'
        ]
    ])('preserves the complete %s declaration in the copyable code block', (name, declaration) => {
        expect(render(name)).toContain(`<code class="language-typescript">${escapeHtml(declaration)}</code>`);
    });

    it('identifies generic interface parameters and defaults above the member list', () => {
        expect(render('CommonProps')).toContain('<h1>CommonProps&lt;THandle = unknown&gt;</h1>');
        expect(render('MutableRef')).toContain('<h1>MutableRef&lt;T&gt;</h1>');
    });
});
