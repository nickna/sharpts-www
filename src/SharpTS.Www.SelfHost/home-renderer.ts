import { composeCode, heroCodeBody, playgroundCodeBody } from './code-samples';
import { sectionMessage as t } from './i18n';
import { showcaseExamples } from './showcase-data';
import { codeBlock, copyButton, githubIcon, renderFooter } from './site-components';
import { escapeHtml, renderRichText } from './site-html';
import type { Locale } from './site-model';
import { routePath } from './site-paths';

function installerSelector(locale: Locale, id: string, className: string = ''): string {
    const label = escapeHtml(t(locale, 'home.gettingStarted', 'Step1_Title'));
    const definitions: Array<{ kind: string; title: string; prompt: string; language: string; command: string }> = [
        {
            kind: 'shell',
            title: 'Shell',
            prompt: '$',
            language: 'bash',
            command: 'curl -fsSL https://sharpts.dev/setup.sh | sh'
        },
        {
            kind: 'powershell',
            title: 'PowerShell',
            prompt: 'PS&gt;',
            language: 'powershell',
            command: 'irm https://sharpts.dev/setup.ps1 | iex'
        }
    ];
    const tabs: string[] = [];
    const panels: string[] = [];
    for (let index = 0; index < definitions.length; index++) {
        const definition = definitions[index];
        const active = index === 0;
        tabs.push(`<button type="button" id="${id}-${definition.kind}-tab" class="tab installer-selector__tab${active ? ' active' : ''}" role="tab" data-installer-tab="${definition.kind}" aria-controls="${id}-${definition.kind}-panel" aria-selected="${active}" tabindex="${active ? '0' : '-1'}">${definition.title}</button>`);
        panels.push(`<div id="${id}-${definition.kind}-panel" class="installer-selector__panel" role="tabpanel" aria-labelledby="${id}-${definition.kind}-tab" data-installer-panel="${definition.kind}"${active ? '' : ' hidden'}><span class="installer-selector__prompt" aria-hidden="true">${definition.prompt}</span><code class="installer-selector__command language-${definition.language}" tabindex="0">${escapeHtml(definition.command)}</code>${copyButton(locale)}</div>`);
    }
    return `<div class="installer-selector${className}" data-installer-selector><div class="tabs installer-selector__tabs" role="tablist" aria-label="${label}">${tabs.join('\n')}</div>${panels.join('\n')}</div>`;
}

function renderHero(locale: Locale): string {
    const bundle = 'home';
    const heroCode = composeCode(t(locale, bundle, 'Hero_CodeComment'), heroCodeBody);
    return `<section class="hero" id="hero">
  <div class="hero__shard hero__shard--blue" aria-hidden="true"></div><div class="hero__shard hero__shard--violet" aria-hidden="true"></div><div class="hero__shard hero__shard--amber" aria-hidden="true"></div>
  <canvas id="hero-particles" class="hero__particles" aria-hidden="true"></canvas>
  <div class="container hero__inner">
    <div class="hero__copy">
      <div class="hero__badge hero-enter hero-enter--1"><span class="hero__badge-dot"></span>${escapeHtml(t(locale, bundle, 'Hero_Badge'))}</div>
      <h1 class="hero__title hero-enter hero-enter--2"><span class="hero__title-word">Sharp</span><span class="hero__title-token">TS</span></h1>
      <p class="hero__tagline hero-enter hero-enter--3">${escapeHtml(t(locale, bundle, 'Hero_Tagline'))}</p>
      <p class="hero__subtagline hero-enter hero-enter--4">${escapeHtml(t(locale, bundle, 'Hero_Subtagline'))}</p>
      <div class="hero__ctas hero-enter hero-enter--5">
        ${installerSelector(locale, 'hero-installer', ' installer-selector--hero')}
        <a href="https://github.com/nickna/SharpTS" target="_blank" rel="noopener" class="btn btn-secondary btn--glow">${githubIcon}${escapeHtml(t(locale, bundle, 'Hero_StarOnGitHub'))}</a>
      </div>
    </div>
    <div class="hero__workbench hero-enter hero-enter--6"><div class="hero__workbench-header" aria-hidden="true"><span>Compiler workbench / 01</span><span>TypeScript → .NET</span></div><div class="hero__code"><div class="code-block hero__code-block"><div class="code-block__header"><span class="hero__code-file">example.ts</span>${copyButton(locale)}</div><div class="code-block__content"><pre><code id="hero-typed-code" class="language-typescript">${escapeHtml(heroCode)}</code></pre></div></div></div><div class="hero__compile-strip" aria-hidden="true"><b>TypeScript</b><i>→</i><span>Lexer</span><i>→</i><span>TypeCheck</span><i>→</i><strong>.NET</strong></div></div>
  </div>
</section>`;
}

interface FeatureCardDefinition {
    key: string;
    color: string;
    icon: string;
}

const featureCards: FeatureCardDefinition[] = [
    { key: 'Card1', color: '--accent-green', icon: '<polyline points="4 17 10 11 4 5"></polyline><line x1="12" y1="19" x2="20" y2="19"></line>' },
    { key: 'Card2', color: '--accent-csharp', icon: '<path d="M12 2L2 7l10 5 10-5-10-5z"></path><path d="M2 17l10 5 10-5"></path><path d="M2 12l10 5 10-5"></path>' },
    { key: 'Card3', color: '--accent-neon', icon: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line>' },
    { key: 'Card4', color: '--accent-ts', icon: '<polyline points="16 18 22 12 16 6"></polyline><polyline points="8 6 2 12 8 18"></polyline>' },
    { key: 'Card5', color: '--accent-yellow', icon: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"></path>' },
    { key: 'Card6', color: '--accent-green', icon: '<rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect><line x1="8" y1="21" x2="16" y2="21"></line><line x1="12" y1="17" x2="12" y2="21"></line>' }
];

function renderFeatures(locale: Locale): string {
    const bundle = 'home.features';
    const cards = featureCards.map(card => `<div class="card feature-card reveal"><div class="feature-card__icon" style="color:var(${card.color})"><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${card.icon}</svg></div><h3 class="feature-card__title">${escapeHtml(t(locale, bundle, card.key + '_Title'))}</h3><p class="feature-card__desc">${renderRichText(t(locale, bundle, card.key + '_Desc'))}</p></div>`);
    return `<section class="section"><div class="container"><h2 class="section-title reveal">${escapeHtml(t(locale, bundle, 'Title'))}</h2><p class="section-subtitle reveal">${escapeHtml(t(locale, bundle, 'Subtitle'))}</p><div class="features-grid">${cards.join('\n')}</div></div></section>`;
}

function renderExamples(locale: Locale): string {
    const bundle = 'home.examples';
    const tabs: string[] = [];
    const panels: string[] = [];
    for (let index = 1; index <= showcaseExamples.length; index++) {
        const active = index === 1;
        tabs.push(`<button type="button" id="example-tab-${index}" class="tab${active ? ' active' : ''}" role="tab" data-example-tab="${index}" aria-controls="example-panel-${index}" aria-selected="${active}" tabindex="${active ? '0' : '-1'}">${escapeHtml(t(locale, bundle, 'Ex' + index + '_Title'))}</button>`);
        panels.push(`<div id="example-panel-${index}" class="examples__body examples__panel" role="tabpanel" aria-labelledby="example-tab-${index}" data-example-panel="${index}"${active ? '' : ' hidden'}><div class="examples__code"><div class="code-block__content"><pre><code class="language-typescript">${escapeHtml(showcaseExamples[index - 1].source)}</code></pre></div></div><div class="examples__output"><div class="code-block__header"><span>${escapeHtml(t(locale, bundle, 'Output'))}</span></div><div class="code-block__content"><pre class="examples__output-text">${escapeHtml(showcaseExamples[index - 1].expectedOutput)}</pre></div></div></div>`);
    }
    return `<section class="section section--alt"><div class="container"><h2 class="section-title reveal">${escapeHtml(t(locale, bundle, 'Title'))}</h2><p class="section-subtitle reveal">${escapeHtml(t(locale, bundle, 'Subtitle'))}</p><div class="examples reveal" data-examples><div class="tabs" role="tablist">${tabs.join('\n')}</div>${panels.join('\n')}</div><p class="examples__cta reveal"><a href="#playground">${escapeHtml(t(locale, bundle, 'Cta_TryYourOwn'))}</a></p></div></section>`;
}

interface UseCaseDefinition {
    key: string;
    title: string | null;
    language: string;
    code: string;
}

const useCases: UseCaseDefinition[] = [
    { key: 'Case1', title: null, language: 'bash', code: 'sharpts rotate-logs.ts' },
    { key: 'Case2', title: null, language: 'bash', code: 'sharpts --compile pricing.ts --ref-asm\nsharpts --compile pricing.ts --pack' },
    { key: 'Case3', title: 'app.csproj', language: 'xml', code: '<Project Sdk="SharpTS.Sdk/1.0.0">\n  <PropertyGroup>\n    <TargetFramework>net10.0</TargetFramework>\n    <SharpTSEntryPoint>src/main.ts</SharpTSEntryPoint>\n  </PropertyGroup>\n</Project>' },
    { key: 'Case4', title: null, language: 'bash', code: 'sharpts --compile tool.ts -t exe\n./tool' }
];

function renderUseCases(locale: Locale): string {
    const bundle = 'home.useCases';
    const cards = useCases.map(useCase => `<div class="card usecase-card reveal"><h3 class="usecase-card__title">${escapeHtml(t(locale, bundle, useCase.key + '_Title'))}</h3><p class="usecase-card__desc">${renderRichText(t(locale, bundle, useCase.key + '_Desc'))}</p>${codeBlock(locale, useCase.title || t(locale, bundle, 'Terminal'), useCase.language, useCase.code)}</div>`);
    return `<section class="section"><div class="container"><h2 class="section-title reveal">${escapeHtml(t(locale, bundle, 'Title'))}</h2><p class="section-subtitle reveal">${escapeHtml(t(locale, bundle, 'Subtitle'))}</p><div class="usecase-grid">${cards.join('\n')}</div></div></section>`;
}

function renderArchitecturePreview(locale: Locale): string {
    const bundle = 'home.architecture';
    const node = (key: string, className: string = ''): string =>
        `<span class="arch-preview__node${className}">${escapeHtml(t(locale, bundle, key))}</span>`;
    return `<section class="section section--alt"><div class="container"><h2 class="section-title reveal">${escapeHtml(t(locale, bundle, 'Title'))}</h2><p class="section-subtitle reveal">${escapeHtml(t(locale, bundle, 'Subtitle'))}</p><div class="arch-preview reveal"><div class="arch-preview__flow">${node('Label_Source')}<span class="arch-preview__sep" aria-hidden="true">→</span>${node('Label_Lexer')}<span class="arch-preview__sep" aria-hidden="true">→</span>${node('Label_Parser')}<span class="arch-preview__sep" aria-hidden="true">→</span>${node('Label_TypeChecker', ' arch-preview__node--accent')}<span class="arch-preview__sep" aria-hidden="true">→</span>${node('Label_Interpreter', ' arch-preview__node--interpret')}<span class="arch-preview__sep arch-preview__sep--or" aria-hidden="true">/</span>${node('Label_ILCompiler', ' arch-preview__node--compile')}</div><a href="/docs/compiler-concepts/compilation-and-native-aot" class="btn btn-primary arch-preview__cta">${escapeHtml(t(locale, bundle, 'Cta_LearnMore'))}<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline></svg></a></div></div></section>`;
}

const playgroundTimingPhases = [
    ['tokenize', 'Tokenize'],
    ['parse', 'Parse'],
    ['validate-modules', 'ValidateModules'],
    ['type-check', 'TypeCheck'],
    ['prepare-interpreter', 'PrepareInterpreter'],
    // Retained for rolling deployments and responses from older workers.
    ['compile', 'Compile'],
    ['analyze-dead-code', 'AnalyzeDeadCode'],
    ['initialize-compiler', 'InitializeCompiler'],
    ['prepare-compilation', 'PrepareCompilation'],
    ['extract-namespaces', 'ExtractNamespaces'],
    ['emit-runtime-types', 'EmitRuntimeTypes'],
    ['analyze-closures', 'AnalyzeClosures'],
    ['define-program-structure', 'DefineProgramStructure'],
    ['analyze-module-bindings', 'AnalyzeModuleBindings'],
    ['define-declarations', 'DefineDeclarations'],
    ['collect-functions', 'CollectFunctions'],
    ['emit-function-bodies', 'EmitFunctionBodies'],
    ['emit-method-bodies', 'EmitMethodBodies'],
    ['emit-entry-point', 'EmitEntryPoint'],
    ['finalize-types', 'FinalizeTypes'],
    ['serialize-assembly', 'SerializeAssembly'],
    ['load', 'Load'],
    ['execute', 'Execute']
] as const;

function renderPlayground(locale: Locale): string {
    const bundle = 'home.playground';
    const defaultCode = composeCode(t(locale, bundle, 'IntroComment') + '\n', playgroundCodeBody);
    const timingData: Array<{ attribute: string; key: string }> = [
        { attribute: 'timing-headline', key: 'TimingHeadline' },
        { attribute: 'timing-failed-headline', key: 'TimingFailedHeadline' },
        { attribute: 'timing-sharp-ts-pipeline', key: 'TimingSharpTSPipeline' },
        { attribute: 'timing-end-to-end', key: 'TimingEndToEnd' },
        { attribute: 'timing-status-completed', key: 'TimingStatusCompleted' },
        { attribute: 'timing-status-failed', key: 'TimingStatusFailed' }
    ];
    for (const [attribute, key] of playgroundTimingPhases) {
        timingData.push(
            { attribute: `phase-${attribute}-name`, key: `TimingPhase${key}Name` },
            { attribute: `phase-${attribute}-description`, key: `TimingPhase${key}Description` });
    }
    const timingAttributes = timingData
        .map(item => `data-${item.attribute}="${escapeHtml(t(locale, bundle, item.key))}"`)
        .join(' ');
    return `<section class="section" id="playground"><div class="container"><h2 class="section-title reveal">${escapeHtml(t(locale, bundle, 'Title'))}</h2><p class="section-subtitle reveal">${escapeHtml(t(locale, bundle, 'Subtitle'))}</p><div class="playground reveal" data-playground data-running="false" data-placeholder="${escapeHtml(t(locale, bundle, 'Placeholder'))}" data-request-failed="${escapeHtml(t(locale, bundle, 'RequestFailed'))}" data-invalid-response="${escapeHtml(t(locale, bundle, 'InvalidResponse'))}" ${timingAttributes}>
  <div class="playground__toolbar"><div class="playground__toolbar-left"><select class="playground__preset" data-playground-preset disabled aria-label="${escapeHtml(t(locale, bundle, 'SelectPreset'))}"><option value="">${escapeHtml(t(locale, bundle, 'SelectPreset'))}</option></select>
    <span role="status" data-playground-preset-status data-unavailable="${escapeHtml(t(locale, bundle, 'PresetsUnavailable'))}"></span>
    <button type="button" class="btn btn-sm btn-secondary" data-playground-preset-retry hidden>${escapeHtml(t(locale, bundle, 'RetryPresets'))}</button>
    <div class="playground__mode" role="group" aria-label="${escapeHtml(t(locale, bundle, 'ModeLabel'))}"><button type="button" class="playground__mode-btn playground__mode-btn--active" data-playground-mode="interpret" aria-pressed="true">${escapeHtml(t(locale, bundle, 'ModeInterpret'))}</button><button type="button" class="playground__mode-btn" data-playground-mode="compile" aria-pressed="false">${escapeHtml(t(locale, bundle, 'ModeCompile'))}</button></div></div><div class="playground__toolbar-right"><button type="button" class="btn btn-sm btn-secondary" data-playground-clear>${escapeHtml(t(locale, bundle, 'Clear'))}</button><button type="button" id="playground-run-btn" class="btn btn-sm btn-primary" data-playground-run aria-busy="false"><span class="playground__spinner" aria-hidden="true"></span><span class="playground__run-label--idle">${escapeHtml(t(locale, bundle, 'Run'))}</span><span class="playground__run-label--running">${escapeHtml(t(locale, bundle, 'Running'))}</span><kbd class="playground__kbd">${escapeHtml(t(locale, bundle, 'RunShortcut'))}</kbd></button></div></div>
  <div class="playground__body"><div class="playground__editor"><div id="playground-editor" class="playground__cm-container"><textarea class="playground__fallback-editor" data-playground-editor spellcheck="false" aria-label="${escapeHtml(t(locale, bundle, 'EditorLabel'))}">${escapeHtml(defaultCode)}</textarea></div></div><div class="playground__output"><div class="playground__output-header"><span>${escapeHtml(t(locale, bundle, 'Output'))}</span><button type="button" class="playground__timing" data-playground-timing data-timing-compiled="${escapeHtml(t(locale, bundle, 'TimingCompiled'))}" data-timing-executed="${escapeHtml(t(locale, bundle, 'TimingExecuted'))}" aria-label="${escapeHtml(t(locale, bundle, 'TimingJourneyLabel'))}" aria-expanded="false" aria-controls="playground-timing-details" hidden><span data-playground-timing-headline></span><span class="playground__timing-chevron" aria-hidden="true">▾</span></button></div><div id="playground-timing-details" class="playground__timing-details" data-playground-timing-details hidden><div class="playground__timing-phases" data-playground-timing-phases role="group" aria-label="${escapeHtml(t(locale, bundle, 'TimingJourneyLabel'))}"></div><p class="playground__timing-description" data-playground-timing-description aria-live="polite"></p><p class="playground__timing-summary"><span data-playground-timing-pipeline></span><span data-playground-timing-total></span></p></div><div class="playground__output-body" data-playground-output role="status" aria-live="polite"><span class="playground__placeholder">${escapeHtml(t(locale, bundle, 'Placeholder'))}</span></div></div></div>
</div></div></section>`;
}

function renderSupportOverview(locale: Locale): string {
    const bundle = 'home.support';
    const cards = ['EverydayTypeScript', 'StandardRuntime', 'PackagesNode', 'KnownLimitations']
        .map(key => `<article class="card support-card"><h3 class="support-card__title">${escapeHtml(t(locale, bundle, `Card_${key}_Title`))}</h3><p class="support-card__body">${escapeHtml(t(locale, bundle, `Card_${key}_Body`))}</p></article>`)
        .join('\n');
    return `<section class="section section--alt"><div class="container"><h2 class="section-title reveal">${escapeHtml(t(locale, bundle, 'Title'))}</h2><p class="section-subtitle reveal">${escapeHtml(t(locale, bundle, 'Subtitle'))}</p><div class="support-overview reveal">${cards}</div><div class="support-overview__actions reveal"><a class="btn btn-primary" href="${routePath(locale.culture, 'conformance')}">${escapeHtml(t(locale, bundle, 'Link_Conformance'))}</a><a class="btn btn-secondary" href="https://github.com/nickna/SharpTS/blob/main/STATUS-NODE.md" target="_blank" rel="noopener">${escapeHtml(t(locale, bundle, 'Link_NodeStatus'))}</a></div></div></section>`;
}

function renderFaq(locale: Locale): string {
    const bundle = 'home.faq';
    const items: string[] = [];
    for (let index = 1; index <= 5; index++) {
        let link = '';
        if (index === 3)
            link = `<a href="https://github.com/nickna/SharpTS/blob/main/STATUS-NODE.md" target="_blank" rel="noopener">${escapeHtml(t(locale, bundle, 'Link_NodeStatus'))}</a>`;
        else if (index === 5)
            link = `<a href="https://github.com/nickna/SharpTS/blob/main/STATUS.md" target="_blank" rel="noopener">${escapeHtml(t(locale, bundle, 'Link_Status'))}</a>`;
        items.push(`<details class="card faq__item"><summary class="faq__question"><span>${escapeHtml(t(locale, bundle, 'Q' + index))}</span><span class="faq__chevron" aria-hidden="true">▾</span></summary><div class="faq__answer"><p>${escapeHtml(t(locale, bundle, 'A' + index))}</p>${link}</div></details>`);
    }
    return `<section class="section"><div class="container"><h2 class="section-title reveal">${escapeHtml(t(locale, bundle, 'Title'))}</h2><p class="section-subtitle reveal">${escapeHtml(t(locale, bundle, 'Subtitle'))}</p><div class="faq reveal">${items.join('\n')}</div></div></section>`;
}

const gettingStartedWriteCode = [
    'interface Config {',
    '    name: string;',
    '    debug: boolean;',
    '}',
    '',
    'const config: Config = { name: "MyApp", debug: true };',
    'console.log(`Starting ${config.name}...`);'
].join('\n');

function renderGettingStarted(locale: Locale): string {
    const bundle = 'home.gettingStarted';
    const codes = [gettingStartedWriteCode, t(locale, bundle, 'RunCode')];
    const titles = ['hello.ts', t(locale, bundle, 'Terminal')];
    const languages = ['typescript', 'bash'];
    const steps: string[] = [];
    for (let index = 1; index <= 3; index++) {
        const content = index === 1
            ? installerSelector(locale, 'getting-started-installer', ' installer-selector--getting-started')
            : codeBlock(locale, titles[index - 2], languages[index - 2], codes[index - 2]);
        steps.push(`<div class="gs-step"><div class="gs-step__number">${index}</div><div class="gs-step__content"><h3 class="gs-step__title">${escapeHtml(t(locale, bundle, 'Step' + index + '_Title'))}</h3><p class="gs-step__desc">${escapeHtml(t(locale, bundle, 'Step' + index + '_Desc'))}</p>${content}</div></div>`);
    }
    return `<section class="section"><div class="container"><h2 class="section-title reveal">${escapeHtml(t(locale, bundle, 'Title'))}</h2><p class="section-subtitle reveal">${escapeHtml(t(locale, bundle, 'Subtitle'))}</p><div class="getting-started reveal">${steps.join('\n')}</div></div></section>`;
}

export function renderHome(locale: Locale): string {
    return `<main class="landing">${renderHero(locale)}<div id="features">${renderFeatures(locale)}</div><div id="examples">${renderExamples(locale)}</div><div id="use-cases">${renderUseCases(locale)}</div><div id="architecture">${renderArchitecturePreview(locale)}</div>${renderPlayground(locale)}<div id="support">${renderSupportOverview(locale)}</div><div id="faq">${renderFaq(locale)}</div><div id="get-started">${renderGettingStarted(locale)}</div>${renderFooter(locale)}</main>`;
}
