import { sectionMessage as t } from './i18n';
import type { Locale } from './site-model';
import { routePath } from './site-paths';
import { escapeHtml } from './site-html';

export interface CopyButtonLabels {
    copy: string;
    copied: string;
    ariaLabel?: string;
}

export interface DocumentationFeedbackOptions {
    kind: 'editorial' | 'api';
    title: string;
    pageUrl: string;
    sourceUrl: string;
    version: string;
    editUrl?: string;
}

const websiteRepository = 'https://github.com/nickna/sharpts-www';

export function editorialDocumentationSourceUrl(slug: string): string {
    return `${websiteRepository}/blob/main/src/SharpTS.Www.SelfHost/docs/${slug}.md`;
}

export function editorialDocumentationEditUrl(slug: string): string {
    return `${websiteRepository}/edit/main/src/SharpTS.Www.SelfHost/docs/${slug}.md`;
}

export function documentationIssueUrl(title: string, pageUrl: string, sourceUrl: string, version: string): string {
    const fields = [
        ['template', 'documentation.yml'],
        ['title', `[Docs]: ${title}`],
        ['page', pageUrl],
        ['source', sourceUrl],
        ['version', version]
    ];
    return `${websiteRepository}/issues/new?${fields.map(field =>
        `${encodeURIComponent(field[0])}=${encodeURIComponent(field[1])}`).join('&')}`;
}

export function renderDocumentationFeedback(options: DocumentationFeedbackOptions): string {
    const primaryLabel = options.kind === 'editorial' ? 'Edit this page' : 'View source';
    const issueLabel = options.kind === 'editorial' ? 'Report a docs issue' : 'Report an API docs issue';
    const primaryUrl = options.kind === 'editorial' ? options.editUrl! : options.sourceUrl;
    const issueUrl = documentationIssueUrl(options.title, options.pageUrl, options.sourceUrl, options.version);
    return `<aside class="docs-feedback" data-docs-feedback aria-label="Documentation feedback"><p>Help improve this documentation.</p><div class="docs-feedback__actions"><a class="docs-feedback__action docs-feedback__action--primary" href="${escapeHtml(primaryUrl)}" target="_blank" rel="noopener">${primaryLabel}</a><a class="docs-feedback__action" href="${escapeHtml(issueUrl)}" target="_blank" rel="noopener">${issueLabel}</a></div></aside>`;
}

const copyIcon = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>`;

export function renderCopyButton(labels: CopyButtonLabels): string {
    const copy = escapeHtml(labels.copy);
    const copied = escapeHtml(labels.copied);
    const aria = labels.ariaLabel ? ` aria-label="${escapeHtml(labels.ariaLabel)}"` : '';
    return `<button type="button" class="copy-btn" data-copy-button data-copy-label="${copy}" data-copied-label="${copied}"${aria}>${copyIcon}<span>${copy}</span></button>`;
}

export const githubIcon = `<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/></svg>`;

export function copyButton(locale: Locale): string {
    return renderCopyButton({
        copy: t(locale, 'common.copyButton', 'Copy'),
        copied: t(locale, 'common.copyButton', 'Copied')
    });
}

export function codeBlock(locale: Locale, title: string, language: string, code: string): string {
    return `<div class="code-block">
  <div class="code-block__header"><span>${escapeHtml(title)}</span>${copyButton(locale)}</div>
  <div class="code-block__content"><pre><code class="language-${escapeHtml(language)}">${escapeHtml(code)}</code></pre></div>
</div>`;
}

export function renderFooter(locale: Locale): string {
    const bundle = 'common.footer';
    const home = routePath(locale.culture, 'home');
    return `<footer class="footer">
  <div class="footer__gradient-border"></div>
  <div class="container footer__inner">
    <div class="footer__top">
      <div class="footer__brand"><a href="${home}" class="footer__logo-link"><span class="footer__logo-name">SharpTS</span></a><p class="footer__tagline">${escapeHtml(t(locale, bundle, 'Tagline'))}</p></div>
      <div class="footer__links">
        <div class="footer__col"><h4 class="footer__col-title">${escapeHtml(t(locale, bundle, 'Col_Resources'))}</h4><a href="/docs">${escapeHtml(t(locale, bundle, 'Link_Documentation'))}</a><a href="https://github.com/nickna/SharpTS" target="_blank" rel="noopener">GitHub</a><a href="https://www.nuget.org/packages/SharpTS" target="_blank" rel="noopener">${escapeHtml(t(locale, bundle, 'Link_NuGet'))}</a><a href="https://github.com/nickna/SharpTS/blob/main/STATUS.md" target="_blank" rel="noopener">${escapeHtml(t(locale, bundle, 'Link_Status'))}</a><a href="https://github.com/nickna/SharpTS/blob/main/ARCHITECTURE.md" target="_blank" rel="noopener">${escapeHtml(t(locale, bundle, 'Link_Architecture'))}</a></div>
        <div class="footer__col"><h4 class="footer__col-title">${escapeHtml(t(locale, bundle, 'Col_Community'))}</h4><a href="https://github.com/nickna/sharpts-www/issues/new/choose" target="_blank" rel="noopener">${escapeHtml(t(locale, bundle, 'Link_ReportWebsiteIssue'))}</a><a href="https://github.com/nickna/sharpts-www/blob/main/CONTRIBUTING.md" target="_blank" rel="noopener">${escapeHtml(t(locale, bundle, 'Link_Contributing'))}</a><a href="https://github.com/nickna/SharpTS/blob/main/LICENSE" target="_blank" rel="noopener">${escapeHtml(t(locale, bundle, 'Link_License'))}</a></div>
        <div class="footer__col"><h4 class="footer__col-title">${escapeHtml(t(locale, bundle, 'Col_OnThisPage'))}</h4><a href="${home}#features">${escapeHtml(t(locale, bundle, 'Link_Features'))}</a><a href="${home}#examples">${escapeHtml(t(locale, bundle, 'Link_CodeExamples'))}</a><a href="${home}#use-cases">${escapeHtml(t(locale, bundle, 'Link_UseCases'))}</a><a href="${home}#playground">${escapeHtml(t(locale, bundle, 'Link_Playground'))}</a><a href="${home}#faq">${escapeHtml(t(locale, bundle, 'Link_Faq'))}</a><a href="/docs">${escapeHtml(t(locale, bundle, 'Link_Documentation'))}</a></div>
      </div>
    </div>
    <div class="footer__bottom"><p>&copy; 2026 <a href="https://github.com/nickna" target="_blank" rel="noopener">Nick Nassiri</a>.</p><p>${escapeHtml(t(locale, bundle, 'BuiltWith'))}</p></div>
  </div>
</footer>`;
}
