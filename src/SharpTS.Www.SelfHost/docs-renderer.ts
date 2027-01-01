import { renderDocumentationPage } from './docs-layout';
import { documentationSections } from './docs-manifest';
import type { LoadedDocumentation, LoadedDocumentationArticle } from './documentation';
import { sharpTsSourceReference } from './sharp-ts-source';
import {
    editorialDocumentationEditUrl,
    editorialDocumentationSourceUrl,
    renderDocumentationFeedback
} from './site-components';
import { escapeHtml } from './site-html';
import { siteOrigin } from './site-model';
import type { BrowserAssets, Locale } from './site-model';
import { docsRoutePath } from './site-paths';

function renderDocsSidebar(article: LoadedDocumentationArticle, documentation: LoadedDocumentation): string {
    const sections = documentationSections.map(section => {
        const items = documentation.published.filter(candidate => candidate.metadata.section === section).map(candidate => {
            const current = candidate.metadata.slug === article.metadata.slug;
            return `<li><a href="${docsRoutePath(candidate.metadata.slug)}"${current ? ' aria-current="page"' : ''}>${escapeHtml(candidate.metadata.title)}</a></li>`;
        }).join('\n');
        return items ? `<p class="docs-sidebar__section">${escapeHtml(section)}</p><ul>${items}</ul>` : '';
    }).join('\n');
    return `<nav class="docs-sidebar__nav" aria-label="Documentation" data-docs-sidebar>${sections}<p class="docs-sidebar__section">API Reference</p><ul><li><a href="/docs/api">API Reference</a></li><li><a href="/docs/api/gui">@sharpts/gui</a></li></ul></nav>`;
}

function renderDocsPagination(article: LoadedDocumentationArticle, documentation: LoadedDocumentation): string {
    const index = documentation.published.findIndex(candidate => candidate.metadata.slug === article.metadata.slug);
    const previous = index > 0 ? documentation.published[index - 1] : null;
    const next = index + 1 < documentation.published.length ? documentation.published[index + 1] : null;
    const previousLink = previous ? `<a class="docs-pagination__previous" href="${docsRoutePath(previous.metadata.slug)}"><span>Previous</span><strong>← ${escapeHtml(previous.metadata.title)}</strong></a>` : '<span></span>';
    const nextLink = next ? `<a class="docs-pagination__next" href="${docsRoutePath(next.metadata.slug)}"><span>Next</span><strong>${escapeHtml(next.metadata.title)} →</strong></a>` : '<span></span>';
    return `<nav class="docs-pagination" aria-label="Documentation pagination">${previousLink}${nextLink}</nav>`;
}

export function renderDocumentationDocument(locale: Locale, article: LoadedDocumentationArticle,
    documentation: LoadedDocumentation, browserAssets: BrowserAssets): string {
    const route = docsRoutePath(article.metadata.slug);
    const canonical = siteOrigin + route;
    const sourceUrl = editorialDocumentationSourceUrl(article.metadata.slug);
    const feedback = renderDocumentationFeedback({
        kind: 'editorial',
        title: article.metadata.title,
        pageUrl: canonical,
        sourceUrl,
        version: sharpTsSourceReference(documentation.sharpTsSource),
        editUrl: editorialDocumentationEditUrl(article.metadata.slug)
    });
    const sidebar = renderDocsSidebar(article, documentation);
    const crumb = article.metadata.slug === 'index' ? '' : `<li><span aria-hidden="true">/</span><span>${escapeHtml(article.metadata.section)}</span></li><li><span aria-hidden="true">/</span><span aria-current="page">${escapeHtml(article.metadata.title)}</span></li>`;
    const outlineItems = article.rendered.headings.map(heading =>
        `<li class="docs-outline__level-${heading.level}"><a href="#${heading.id}">${escapeHtml(heading.text)}</a></li>`
    ).join('\n');
    return renderDocumentationPage(locale, browserAssets, {
        page: 'docs',
        canonical,
        article: {
            title: article.metadata.title,
            section: article.metadata.section,
            description: article.metadata.description,
            content: article.rendered.html
        },
        sidebar,
        breadcrumbs: crumb,
        outlineItems,
        introduction: '<p class="docs-language-notice">Documentation is currently available in English.</p>',
        version: `Tested with SharpTS <a href="${documentation.sharpTsSource.sourceUrl}" target="_blank" rel="noopener">${escapeHtml(documentation.sharpTsSource.displayVersion)}</a>`,
        feedback,
        pagination: renderDocsPagination(article, documentation)
    });
}
