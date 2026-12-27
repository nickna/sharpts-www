import type {
    ApiReferenceCatalog,
    ApiReferenceMember,
    ApiReferencePage,
    ApiReferenceSignature,
    ApiReferenceSymbol,
    ApiReferenceTypeParameter,
    ApiReferenceTypePart
} from './api-reference';
import { renderDocumentationPage } from './docs-layout';
import type { DocumentationContent } from './docs-layout';
import { documentationSections } from './docs-manifest';
import type { LoadedDocumentation } from './documentation';
import { sharpTsSourceReference } from './sharp-ts-source';
import { codeBlock, renderDocumentationFeedback } from './site-components';
import { escapeHtml } from './site-html';
import { siteOrigin } from './site-model';
import type { BrowserAssets, Locale } from './site-model';
import { docsRoutePath } from './site-paths';

function apiTypeText(parts: ApiReferenceTypePart[] | undefined): string {
    return (parts || []).map(part => part.text).join('');
}

function renderApiType(parts: ApiReferenceTypePart[] | undefined, catalog: ApiReferenceCatalog): string {
    return (parts || []).map(part => {
        const symbol = part.symbolId ? catalog.symbols.find((candidate) => candidate.id === part.symbolId) : null;
        const text = escapeHtml(part.text);
        return symbol ? `<a class="api-type-link" href="${symbol.route}">${text}</a>` : text;
    }).join('');
}

function apiSlug(value: string): string {
    return value.replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/[^A-Za-z0-9]+/g, '-')
        .replace(/^-|-$/g, '').toLowerCase();
}

function apiValue(value: unknown): string {
    if (value === undefined) return '—';
    return JSON.stringify(value);
}

function renderApiProse(value: string): string {
    return value.split(/\r?\n\s*\r?\n/)
        .map(paragraph => `<p>${escapeHtml(paragraph).replace(/\r?\n/g, '<br>')}</p>`)
        .join('');
}

function apiExampleSource(value: string): string {
    const match = /^```(?:typescript|ts)?\s*\r?\n([\s\S]*?)\r?\n```$/.exec(value.trim());
    return match ? match[1] : value.trim();
}

function apiTypeParametersText(typeParameters: ApiReferenceTypeParameter[]): string {
    return typeParameters.length ? '<' + typeParameters.map((parameter) => {
        let text = parameter.name;
        if (parameter.constraint) text += ' extends ' + apiTypeText(parameter.constraint);
        if (parameter.default) text += ' = ' + apiTypeText(parameter.default);
        return text;
    }).join(', ') + '>' : '';
}

function apiSignatureText(name: string, signature: ApiReferenceSignature, aliasParameters?: ApiReferenceTypeParameter[]): string {
    const generics = apiTypeParametersText(signature.typeParameters);
    const parameters = signature.parameters.map((parameter) => {
        let text = (parameter.rest ? '...' : '') + parameter.name + (parameter.optional ? '?' : '') + ': ' +
            apiTypeText(parameter.type);
        if (parameter.default !== undefined) text += ' = ' + parameter.default;
        return text;
    }).join(', ');
    const call = `${generics}(${parameters})`;
    const returns = apiTypeText(signature.returns.type);
    if (aliasParameters)
        return `type ${name}${apiTypeParametersText(aliasParameters)} = ${call} => ${returns}`;
    return `${name}${call}: ${returns}`;
}

function renderApiSearch(catalog: ApiReferenceCatalog): string {
    const fallback = catalog.categories.map((category) =>
        `<li><a href="${category.route}">${escapeHtml(category.title)}</a></li>`).join('');
    return `<section class="api-search" aria-label="Search API Reference" data-api-search data-search-url="/docs/api/search-index.json">
  <label for="api-search-input">Search <code>@sharpts/gui</code></label>
  <div class="api-search__field"><input id="api-search-input" type="search" autocomplete="off" placeholder="Search symbols" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="api-search-results" data-api-search-input></div>
  <ul id="api-search-results" class="api-search__results" role="listbox" hidden data-api-search-results></ul>
  <p class="api-search__status" role="status" aria-live="polite" data-api-search-status></p>
</section><noscript><nav class="api-search-fallback" aria-label="Browse API categories"><p>Browse API categories</p><ul>${fallback}</ul></nav></noscript>`;
}

function renderApiSymbolList(symbols: ApiReferenceSymbol[]): string {
    if (!symbols.length) return '<p>No public symbols are assigned to this category.</p>';
    return `<div class="api-symbol-grid">${symbols.map(symbol => `<a class="api-symbol-card" href="${symbol.route}"><span class="api-kind">${escapeHtml(symbol.kind)}</span><strong><code>${escapeHtml(symbol.name)}</code></strong><p>${escapeHtml(symbol.summary)}</p></a>`).join('')}</div>`;
}

function renderApiCategories(catalog: ApiReferenceCatalog): string {
    return `<div class="api-category-grid">${catalog.categories.map((category) => `<a class="api-category-card" href="${category.route}"><strong>${escapeHtml(category.title)}</strong><span>${category.symbolIds.length} symbols</span><p>${escapeHtml(category.summary)}</p></a>`).join('')}</div>`;
}

function renderApiSignature(locale: Locale, symbol: ApiReferenceSymbol, signature: ApiReferenceSignature,
    index: number, catalog: ApiReferenceCatalog): string {
    const suffix = symbol.signatures.length > 1 ? ` ${index + 1}` : '';
    const parameters = signature.parameters.length ? `<h3 id="parameters${index || ''}">Parameters${suffix}</h3><div class="api-table-wrap"><table class="api-table"><thead><tr><th>Name</th><th>Type</th><th>Description</th></tr></thead><tbody>${signature.parameters.map((parameter) => `<tr><td><code>${escapeHtml(parameter.name)}</code>${parameter.optional ? ' <span class="api-optional">optional</span>' : ''}</td><td><code>${renderApiType(parameter.type, catalog)}</code>${parameter.default !== undefined ? `<div class="api-default">Default: <code>${escapeHtml(parameter.default)}</code></div>` : ''}</td><td>${escapeHtml(parameter.description)}</td></tr>`).join('')}</tbody></table></div>` : '';
    const returnType = apiTypeText(signature.returns.type);
    const description = signature.returns.description ? ' — ' + escapeHtml(signature.returns.description) : '';
    const returns = returnType === 'void' ? '' : `<h3 id="returns${index || ''}">Returns${suffix}</h3><p><code>${renderApiType(signature.returns.type, catalog)}</code>${description}</p>`;
    return `<section class="api-signature"><h2 id="signature${index || ''}">Signature${suffix}</h2><div class="docs-code">${codeBlock(locale, 'TypeScript', 'typescript', apiSignatureText(symbol.name, signature, symbol.kind === 'Type alias' ? symbol.typeParameters : undefined))}</div>${parameters}${returns}</section>`;
}

function renderApiMember(locale: Locale, member: ApiReferenceMember, catalog: ApiReferenceCatalog): string {
    const modifiers = `${member.isReadonly ? 'readonly ' : ''}${member.name}${member.optional ? '?' : ''}`;
    const signature = member.signatures.length
        ? member.signatures.map((value) => apiSignatureText(modifiers, value)).join('\n')
        : `${modifiers}: ${apiTypeText(member.type)}`;
    const details: string[] = [];
    if (member.default !== undefined) details.push(`Default: <code>${escapeHtml(apiValue(member.default))}</code>`);
    const values = member.enumValues || [];
    if (values.length) details.push(`Values: ${values.map((value) => `<code>${escapeHtml(apiValue(value))}</code>`).join(', ')}`);
    if (member.inherited) details.push('Inherited');
    const remarks = member.remarks ? `<h4>Remarks</h4>${renderApiProse(member.remarks)}` : '';
    const throws = member.throws?.length ? `<h4>Throws</h4><ul>${member.throws.map((value: string) => `<li>${escapeHtml(value)}</li>`).join('')}</ul>` : '';
    const examples = member.examples?.length ? `<h4>Examples</h4>${member.examples.map((value: string) => `<div class="docs-code">${codeBlock(locale, 'TypeScript', 'typescript', apiExampleSource(value))}</div>`).join('')}` : '';
    const description = member.description ? `<p>${escapeHtml(member.description)}</p>` : '';
    return `<section class="api-member" id="member-${apiSlug(member.name)}"><h3><code>${escapeHtml(member.name)}</code></h3><pre><code class="language-typescript">${escapeHtml(signature)}</code></pre>${description}${details.length ? `<p class="api-member__details">${details.join(' · ')}</p>` : ''}${member.type ? `<p class="api-member__type">Type: <code>${renderApiType(member.type, catalog)}</code></p>` : ''}${remarks}${throws}${examples}</section>`;
}

function renderApiControl(symbol: ApiReferenceSymbol, catalog: ApiReferenceCatalog): string {
    if (!symbol.control) return '';
    const props = symbol.control.propsType;
    const propsType = renderApiType([{ text: props, symbolId: symbol.entryPoint + ':' + props }], catalog);
    const child = symbol.control.children;
    const maximum = child.maximum < 0 ? 'unbounded' : String(child.maximum);
    const rows = symbol.control.props.map((prop) => `<tr><td><code>${escapeHtml(prop.name)}</code>${prop.required ? ' <span class="api-required">required</span>' : ''}</td><td><code>${escapeHtml(prop.type)}</code></td><td>${escapeHtml(prop.documentation)}${prop.default !== undefined ? `<div class="api-default">Default: <code>${escapeHtml(apiValue(prop.default))}</code></div>` : ''}${prop.enumValues?.length ? `<div class="api-values">Values: ${(prop.enumValues || []).map((value) => `<code>${escapeHtml(apiValue(value))}</code>`).join(', ')}</div>` : ''}</td></tr>`).join('');
    return `<h2 id="control-metadata">Control metadata</h2><dl class="api-metadata"><div><dt>Native type</dt><dd><code>${escapeHtml(symbol.control.nativeType)}</code></dd></div><div><dt>Props</dt><dd><code>${propsType}</code></dd></div><div><dt>Children</dt><dd>${escapeHtml(child.model)} (${child.minimum}–${maximum})</dd></div><div><dt>Handle</dt><dd><code>${escapeHtml(symbol.control.handle)}</code></dd></div></dl><h2 id="props">Props</h2><div class="api-table-wrap"><table class="api-table"><thead><tr><th>Name</th><th>Type</th><th>Description</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

function renderApiSymbol(locale: Locale, symbol: ApiReferenceSymbol, catalog: ApiReferenceCatalog): string {
    let declaration = '';
    if (!symbol.signatures.length && symbol.type) {
        const prefix = symbol.kind === 'Type alias' ? 'type ' : 'const ';
        const name = symbol.name + apiTypeParametersText(symbol.typeParameters);
        declaration = `<h2 id="definition">Definition</h2><div class="docs-code">${codeBlock(locale, 'TypeScript', 'typescript', `${prefix}${name} = ${apiTypeText(symbol.type)}`)}</div>`;
    }
    const signatures = symbol.signatures.map((signature, index) => renderApiSignature(locale, symbol, signature, index, catalog)).join('');
    const values = symbol.enumValues || [];
    const enumValues = values.length ? `<h2 id="values">Values</h2><ul class="api-values-list">${values.map((value) => `<li><code>${escapeHtml(apiValue(value))}</code></li>`).join('')}</ul>` : '';
    const members = symbol.members.length ? `<h2 id="members">Members</h2><div class="api-members">${symbol.members.map((member) => renderApiMember(locale, member, catalog)).join('')}</div>` : '';
    const related = symbol.related.length ? `<h2 id="related">Related symbols</h2><ul class="api-related">${symbol.related.map((id: string) => catalog.symbols.find((candidate) => candidate.id === id)).filter((candidate) => candidate !== undefined).map((candidate) => `<li><a href="${candidate!.route}"><code>${escapeHtml(candidate!.name)}</code></a> <span>${escapeHtml(candidate!.kind)}</span></li>`).join('')}</ul>` : '';
    const source = symbol.source ? `<h2 id="source">Source</h2><p><a href="${symbol.source.url}" target="_blank" rel="noopener"><code>${escapeHtml(symbol.source.file)}:${symbol.source.line}</code></a> at SharpTS revision <code>${escapeHtml(catalog.package.revision)}</code>.</p>` : '';
    const defaultValue = symbol.defaultValue !== undefined ? `<h2 id="default-value">Default value</h2><p><code>${escapeHtml(String(symbol.defaultValue))}</code></p>` : '';
    const remarks = symbol.remarks ? `<h2 id="remarks">Remarks</h2>${renderApiProse(symbol.remarks)}` : '';
    const throws = symbol.throws?.length ? `<h2 id="throws">Throws</h2><ul class="api-throws">${symbol.throws.map((value: string) => `<li>${escapeHtml(value)}</li>`).join('')}</ul>` : '';
    const examples = symbol.examples?.length ? `<h2 id="examples">Examples</h2><div class="api-examples">${symbol.examples.map((value: string) => `<div class="docs-code">${codeBlock(locale, 'TypeScript', 'typescript', apiExampleSource(value))}</div>`).join('')}</div>` : '';
    return `${declaration}${defaultValue}${signatures}${enumValues}${renderApiControl(symbol, catalog)}${members}${remarks}${throws}${examples}${related}${source}`;
}

function renderApiSidebar(page: ApiReferencePage, documentation: LoadedDocumentation,
    catalog: ApiReferenceCatalog): string {
    const editorial = documentationSections.map(section => {
        const first = documentation.published.find(article => article.metadata.section === section);
        return first ? `<li><a href="${docsRoutePath(first.metadata.slug)}">${escapeHtml(section)}</a></li>` : '';
    }).join('');
    const packageCurrent = page.kind === 'package';
    const currentSymbol = page.kind === 'symbol' ? page.symbol : null;
    const categories = catalog.categories.map((category) => {
        const current = page.kind === 'category' && page.category.id === category.id;
        const symbolCurrent = currentSymbol && currentSymbol.category === category.id;
        return `<li><a href="${category.route}"${current ? ' aria-current="page"' : ''}>${escapeHtml(category.title)}</a>${symbolCurrent && currentSymbol ? `<a class="docs-sidebar__symbol" href="${currentSymbol.route}" aria-current="page"><code>${escapeHtml(currentSymbol.name)}</code></a>` : ''}</li>`;
    }).join('');
    return `<nav class="docs-sidebar__nav" aria-label="Documentation" data-docs-sidebar><p class="docs-sidebar__section">Documentation</p><ul><li><a href="/docs">Overview</a></li>${editorial}</ul><p class="docs-sidebar__section">API Reference</p><ul><li><a href="/docs/api"${page.kind === 'landing' ? ' aria-current="page"' : ''}>Overview</a></li><li><a href="/docs/api/gui"${packageCurrent ? ' aria-current="page"' : ''}>@sharpts/gui</a></li>${categories}</ul></nav>`;
}

function apiPageDetails(locale: Locale, page: ApiReferencePage, catalog: ApiReferenceCatalog): DocumentationContent {
    if (page.kind === 'landing') return {
        title: 'API Reference',
        section: 'SharpTS APIs',
        description: 'Generated reference documentation for the public SharpTS TypeScript packages.',
        content: `<h2 id="packages">Packages</h2><a class="api-package-card" href="/docs/api/gui"><strong><code>@sharpts/gui</code></strong><span>${catalog.symbols.length} public symbols</span><p>Native desktop GUI components, composition, state, lifecycle, services, JSX runtimes, testing, and devtools.</p></a>`
    };
    if (page.kind === 'package') return {
        title: '@sharpts/gui',
        section: 'API Reference',
        description: 'Complete public TypeScript API for SharpTS native desktop applications.',
        content: `<h2 id="categories">Categories</h2>${renderApiCategories(catalog)}`
    };
    if (page.kind === 'category') return {
        title: page.category.title,
        section: '@sharpts/gui',
        description: page.category.summary,
        content: `<h2 id="symbols">Symbols</h2>${renderApiSymbolList(page.category.symbolIds.map((id: string) => catalog.symbols.find((symbol) => symbol.id === id)!).filter((symbol) => symbol !== undefined))}`
    };
    const category = catalog.categories.find((candidate) => candidate.id === page.symbol.category);
    return {
        title: page.symbol.kind === 'Interface'
            ? page.symbol.name + apiTypeParametersText(page.symbol.typeParameters) : page.symbol.name,
        section: `${page.symbol.kind} · ${category ? category.title : page.symbol.category}`,
        description: page.symbol.summary,
        content: renderApiSymbol(locale, page.symbol, catalog)
    };
}

function renderApiOutlineItems(page: ApiReferencePage): string {
    const items: { id: string; text: string }[] = [];
    if (page.kind === 'landing') items.push({ id: 'packages', text: 'Packages' });
    else if (page.kind === 'package') items.push({ id: 'categories', text: 'Categories' });
    else if (page.kind === 'category') items.push({ id: 'symbols', text: 'Symbols' });
    else {
        if (page.symbol.type && !page.symbol.signatures.length) items.push({ id: 'definition', text: 'Definition' });
        if (page.symbol.defaultValue !== undefined) items.push({ id: 'default-value', text: 'Default value' });
        if (page.symbol.signatures.length) items.push({ id: 'signature', text: 'Signature' });
        if (page.symbol.enumValues?.length) items.push({ id: 'values', text: 'Values' });
        if (page.symbol.control) items.push({ id: 'control-metadata', text: 'Control metadata' }, { id: 'props', text: 'Props' });
        if (page.symbol.members.length) items.push({ id: 'members', text: 'Members' });
        if (page.symbol.remarks) items.push({ id: 'remarks', text: 'Remarks' });
        if (page.symbol.throws?.length) items.push({ id: 'throws', text: 'Throws' });
        if (page.symbol.examples?.length) items.push({ id: 'examples', text: 'Examples' });
        if (page.symbol.related.length) items.push({ id: 'related', text: 'Related symbols' });
        if (page.symbol.source) items.push({ id: 'source', text: 'Source' });
    }
    return items.map(item => `<li><a href="#${item.id}">${escapeHtml(item.text)}</a></li>`).join('');
}

export function renderApiReferenceDocument(locale: Locale, page: ApiReferencePage,
    catalog: ApiReferenceCatalog, documentation: LoadedDocumentation, browserAssets: BrowserAssets): string {
    const details = apiPageDetails(locale, page, catalog);
    const canonical = siteOrigin + page.route;
    const sourceUrl = page.kind === 'symbol' && page.symbol.source
        ? page.symbol.source.url
        : catalog.package.sourceUrl;
    const sourceReference = sharpTsSourceReference(catalog.package);
    const sourceDisplay = catalog.package.releaseVersion === null
        ? catalog.package.revision.slice(0, 12)
        : catalog.package.releaseVersion;
    const feedback = renderDocumentationFeedback({
        kind: 'api',
        title: details.title,
        pageUrl: canonical,
        sourceUrl,
        version: sourceReference
    });
    const sidebar = renderApiSidebar(page, documentation, catalog);
    const crumbs = page.kind === 'landing' ? '' : page.kind === 'package'
        ? '<li><span aria-hidden="true">/</span><span aria-current="page">@sharpts/gui</span></li>'
        : page.kind === 'category'
            ? `<li><span aria-hidden="true">/</span><a href="/docs/api/gui">@sharpts/gui</a></li><li><span aria-hidden="true">/</span><span aria-current="page">${escapeHtml(page.category.title)}</span></li>`
            : `<li><span aria-hidden="true">/</span><a href="/docs/api/gui">@sharpts/gui</a></li><li><span aria-hidden="true">/</span><a href="/docs/api/gui/${escapeHtml(page.symbol.category)}">${escapeHtml(catalog.categories.find((category) => category.id === page.symbol.category)?.title || page.symbol.category)}</a></li><li><span aria-hidden="true">/</span><span aria-current="page">${escapeHtml(page.symbol.name)}</span></li>`;
    return renderDocumentationPage(locale, browserAssets, {
        page: 'api',
        canonical,
        article: details,
        sidebar,
        breadcrumbs: '<li><span aria-hidden="true">/</span><a href="/docs/api">API Reference</a></li>' + crumbs,
        outlineItems: renderApiOutlineItems(page),
        introduction: renderApiSearch(catalog),
        version: `<code>${escapeHtml(catalog.package.name)}</code> · SharpTS <a href="${catalog.package.sourceUrl}" target="_blank" rel="noopener">${escapeHtml(sourceDisplay)}</a>`,
        feedback
    });
}
