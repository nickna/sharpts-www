import type { ConformanceData } from './conformance-data';
import { renderConformance } from './conformance-renderer';
import { renderHome } from './home-renderer';
import { sectionMessage as t } from './i18n';
import type { PerformanceData } from './performance-data';
import { renderPerformance } from './performance-renderer';
import { renderPage } from './site-layout';
import { siteOrigin } from './site-model';
import type { BrowserAssets, Locale, PageKind } from './site-model';
import { routePath } from './site-paths';

export { renderApiReferenceDocument } from './api-renderer';
export { renderDocumentationDocument } from './docs-renderer';
export { renderConformance, renderHome, renderPerformance };

export function renderDocument(locale: Locale, page: PageKind, browserAssets: BrowserAssets,
    conformanceData: ConformanceData, performanceData: PerformanceData): string {
    const title = t(locale, page, 'Meta_Title');
    const description = t(locale, page, 'Meta_Description');
    const body = page === 'home'
        ? renderHome(locale)
        : page === 'conformance' ? renderConformance(locale, conformanceData) : renderPerformance(locale, performanceData);
    return renderPage(locale, browserAssets, {
        page,
        canonical: siteOrigin + routePath(locale.culture, page),
        title,
        description,
        ogTitle: page === 'home' ? t(locale, page, 'Og_Title') : title,
        ogDescription: page === 'home' ? t(locale, page, 'Og_Description') : description
    }, `<div class="page">${body}</div>`);
}
