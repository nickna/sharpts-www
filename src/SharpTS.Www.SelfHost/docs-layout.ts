import { renderFooter } from './site-components';
import { escapeHtml } from './site-html';
import { renderPage } from './site-layout';
import type { BrowserAssets, Locale } from './site-model';

export interface DocumentationContent {
    title: string;
    section: string;
    description: string;
    content: string;
}

interface DocumentationLayout {
    page: 'docs' | 'api';
    canonical: string;
    article: DocumentationContent;
    sidebar: string;
    breadcrumbs: string;
    outlineItems: string;
    introduction: string;
    version: string;
    feedback: string;
    pagination?: string;
}

function renderOutline(items: string, mobile: boolean): string {
    if (mobile)
        return `<details class="docs-mobile-outline" data-docs-outline><summary>On this page</summary><nav aria-label="On this page"><ul>${items}</ul></nav></details>`;
    return `<aside class="docs-outline" data-docs-outline><p>On this page</p><nav aria-label="On this page"><ul>${items}</ul></nav></aside>`;
}

export function renderDocumentationPage(locale: Locale, browserAssets: BrowserAssets, options: DocumentationLayout): string {
    const article = options.article;
    const api = options.page === 'api';
    const title = article.title + (api ? ' · SharpTS API Reference' : ' · SharpTS Documentation');
    const pagination = options.pagination ? '\n        ' + options.pagination : '';
    const body = `<div class="page docs-page">
    <div class="docs-mobile-controls"><details class="docs-mobile-menu"><summary>Documentation</summary>${options.sidebar}</details>${renderOutline(options.outlineItems, true)}</div>
    <div class="docs-layout">
      <aside class="docs-sidebar">${options.sidebar}</aside>
      <main class="docs-main" id="main-content">
        <nav class="docs-breadcrumbs" aria-label="Breadcrumb"><ol><li><a href="/docs">Documentation</a></li>${options.breadcrumbs}</ol></nav>
        ${options.introduction}
        <article class="docs-article${api ? ' api-article' : ''}">
          <header class="docs-article__header"><p class="docs-article__section">${escapeHtml(article.section)}</p><h1>${escapeHtml(article.title)}</h1><p>${escapeHtml(article.description)}</p><span class="docs-tested">${options.version}</span></header>
          ${article.content}
        </article>
        ${options.feedback}${pagination}
      </main>
      ${renderOutline(options.outlineItems, false)}
    </div>
    ${renderFooter(locale)}
  </div>`;
    return renderPage(locale, browserAssets, {
        page: options.page,
        canonical: options.canonical,
        title,
        description: article.description
    }, body);
}
