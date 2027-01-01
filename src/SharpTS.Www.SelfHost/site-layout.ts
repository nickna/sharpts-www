import { sectionMessage as t } from './i18n';
import { githubIcon } from './site-components';
import { escapeHtml } from './site-html';
import { cultures, siteOrigin } from './site-model';
import type { BrowserAssets, Locale, PageKind } from './site-model';
import { routePath } from './site-paths';

function languageSelector(locale: Locale, page: PageKind): string {
    const languageBundle = 'common.languageSelector';
    const label = escapeHtml(t(locale, languageBundle, 'ChangeLanguage'));
    const currentLanguage = escapeHtml(locale.culture.displayName);
    const items = cultures.map(culture => {
        const active = culture.code === locale.culture.code;
        const check = active
            ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>'
            : '';
        return `<li role="option" aria-selected="${active}"><a class="lang-selector__item${active ? ' lang-selector__item--active' : ''}" href="${routePath(culture, page)}" hreflang="${culture.code}"><span class="lang-selector__check" aria-hidden="true">${check}</span>${escapeHtml(culture.displayName)}</a></li>`;
    }).join('\n');

    return `<details class="lang-selector">
  <summary class="lang-selector__button" title="${label}" aria-label="${currentLanguage} — ${label}">
    <svg class="lang-selector__globe" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><line x1="2" y1="12" x2="22" y2="12"></line><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path></svg>
    <span class="lang-selector__current">${currentLanguage}</span>
    <svg class="lang-selector__chevron" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><polyline points="6 9 12 15 18 9"></polyline></svg>
  </summary>
  <ul class="lang-selector__menu" role="listbox" aria-label="${label}">${items}</ul>
</details>`;
}

function renderNav(locale: Locale, page: PageKind | 'docs'): string {
    const bundle = 'common';
    const home = routePath(locale.culture, 'home');
    const conformance = routePath(locale.culture, 'conformance');
    const performance = routePath(locale.culture, 'performance');
    return `<header class="nav" data-nav>
  <div class="container nav__inner">
    <a href="${home}" class="nav__logo"><img src="/img/sharpts-logo.png" alt="SharpTS logo" class="nav__logo-icon" width="32" height="32"><span class="nav__logo-text">SharpTS</span></a>
    <nav class="nav__links" id="site-navigation" data-nav-links>
      <a href="${home}#features" class="nav__link">${escapeHtml(t(locale, bundle, 'Nav_Features'))}</a>
      <a href="${home}#examples" class="nav__link">${escapeHtml(t(locale, bundle, 'Nav_Examples'))}</a>
      <a href="${conformance}" class="nav__link"${page === 'conformance' ? ' aria-current="page"' : ''}>${escapeHtml(t(locale, bundle, 'Nav_Conformance'))}</a>
      <a href="${performance}" class="nav__link"${page === 'performance' ? ' aria-current="page"' : ''}>${escapeHtml(t(locale, bundle, 'Nav_Performance'))}</a>
      <a href="${home}#playground" class="nav__link">${escapeHtml(t(locale, bundle, 'Nav_Playground'))}</a>
      <a href="/docs" class="nav__link"${page === 'docs' ? ' aria-current="page"' : ''}>${escapeHtml(t(locale, bundle, 'Nav_Documentation'))}</a>
      <a href="https://github.com/nickna/SharpTS" target="_blank" rel="noopener" class="nav__link nav__link--github" aria-label="GitHub">${githubIcon}</a>
      ${page === 'docs' ? '' : languageSelector(locale, page)}
    </nav>
    <button type="button" class="nav__hamburger" data-nav-toggle aria-controls="site-navigation" aria-expanded="false" aria-label="${escapeHtml(t(locale, bundle, 'Nav_ToggleAriaLabel'))}"><span></span><span></span><span></span></button>
  </div>
</header>`;
}

function alternateLinks(page: PageKind): string {
    const links = cultures.map(culture => `<link rel="alternate" hreflang="${culture.code}" href="${siteOrigin}${routePath(culture, page)}">`).join('\n');
    return links + `\n<link rel="alternate" hreflang="x-default" href="${siteOrigin}${routePath(cultures[0], page)}">`;
}

interface PageMetadata {
    page: PageKind | 'docs' | 'api';
    canonical: string;
    title: string;
    description: string;
    ogTitle?: string;
    ogDescription?: string;
}

export function renderPage(locale: Locale, browserAssets: BrowserAssets, metadata: PageMetadata, body: string): string {
    const page = metadata.page;
    const isDocs = page === 'docs' || page === 'api';
    const bodyClass = page === 'api' ? 'page-docs page-api' : 'page-' + page;
    const ogTitle = metadata.ogTitle || metadata.title;
    const ogDescription = metadata.ogDescription || metadata.description;
    const alternates = page === 'docs' || page === 'api' ? '' : '  ' + alternateLinks(page) + '\n';
    const preloadScript = page === 'home' ? '  <script src="/js/preload.js"></script>\n' : '';
    const script = page === 'home' ? browserAssets.script
        : page === 'conformance' ? browserAssets.conformanceScript
        : page === 'performance' ? browserAssets.performanceScript : browserAssets.docsScript;
    return `<!doctype html>
<html lang="${locale.culture.code}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="${escapeHtml(metadata.description)}">
  <meta name="theme-color" content="#f2efe7">
  <meta property="og:title" content="${escapeHtml(ogTitle)}">
  <meta property="og:description" content="${escapeHtml(ogDescription)}">
  <meta property="og:type" content="${isDocs ? 'article' : 'website'}">
  <meta property="og:url" content="${metadata.canonical}">
  <meta property="og:image" content="${siteOrigin}/img/sharpts-og.png">
  <meta property="og:locale" content="${locale.culture.openGraphLocale}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(ogTitle)}">
  <meta name="twitter:description" content="${escapeHtml(ogDescription)}">
  <meta name="twitter:image" content="${siteOrigin}/img/sharpts-og.png">
  <link rel="canonical" href="${metadata.canonical}">
${alternates}  <title>${escapeHtml(metadata.title)}</title>
  <link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48">
  <link rel="icon" type="image/png" href="/favicon.png" sizes="any">
${preloadScript}  <link rel="stylesheet" href="/css/${browserAssets.siteStyle}">
  <link rel="stylesheet" href="/assets/browser/${browserAssets.style}">
</head>
<body class="${bodyClass}">
  ${renderNav(locale, page === 'api' ? 'docs' : page)}
  ${body}
  <script type="module" src="/assets/browser/${script}"></script>${isDocs ? '' : '\n'}
</body>
</html>
`;
}
