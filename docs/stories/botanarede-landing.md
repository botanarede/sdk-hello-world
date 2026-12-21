# Story: Botanarede Landing — isolated declarative showcase

Status: proposed
Persona: Product Manager (story), Developer (tasks)
SDK pin: vendored tarball `vendor/botanarede-sdk-0.1.3-147f15b.tgz` (0.1.3), unchanged

## Goal

Build an isolated landing page test, "Botanarede Landing", that exposes every
already-implemented, declarative capability of the SDK: all section types,
site chrome, theming, surfaces, feature flags, SEO/metadata, data bindings
with synthetic data, and the one built-in animation. Only what the shipped
0.1.3 tarball actually implements. Nothing invented, no SDK changes.

## Verified capability inventory (source: extracted tarball, 2026-12-21)

Verified in `dist/index.mjs` (`V1_COMPONENT_CONTRACTS`, 23 section types),
`dist/index.d.ts` (document schemas), `dist/components/index.d.ts`,
`dist/theme/index.d.ts`, `dist/deploy/index.d.ts`, `dist/render/index.d.ts`.

Section types (23): HeroCarousel, TextMedia, CtaBanner, MarkdownPage,
EventGrid, RadarSection, FaqAccordion, AlbumGrid, MembersGrid, MenuList,
MenuDisplay, LunchSection, MediaGallery, PhotoGallery, ContactTabs,
ContactTabsAdvanced, SectionDialog, ContactSection, ContactSectionConnected,
DeclaredForm, SiteFooter, FloatingContact, StructuredData. All top-level
props optional; nested required fields per contract.

Site document: `site` (title, locale, timeZone, description, keywords,
image, nav, menuLinks, menuLabel, closeLabel, logo, footer, notFound,
colors, theme, jsonLd, robotsDisallow, robotsExtra, baseUrl, host) and
`tenant` (tenantId, name, features, layouts with slots, pages with route,
layoutId, sections, feature, seo). Section envelope: id, type, slot, props,
feature, binding, surface. Layout slots: main by default; footer for
SiteFooter/FloatingContact; header for StructuredData.

Theming: `site.colors` overrides (8 base keys plus accent2 trio);
`site.theme.surfaces` (primary, secondary, dark, light) selected per section
via `surface`; `site.theme.fonts` heading/body stacks; `fontFaces` and
`background`/`pageBackgrounds` exist in schema but need asset bytes supplied
through the render input, with no CLI surface found — out of scope below.

Behavior/animation, honestly: 8 behavior kinds are typed, but the rendered
engine ships no handlers, so dispatched behaviors are no-ops in a static
site. The only real animation is the HeroCarousel crossfade (opacity 0.5s
ease-in-out, autoplay default 5000ms, paused under prefers-reduced-motion).
There are no declarative animation, transition, reveal, or parallax props.
Interactive pieces that work locally in the browser: FaqAccordion expand,
ContactTabs/ContactTabsAdvanced tab switching with hash, SectionDialog modal
with hash, MenuDisplay page navigation and fullscreen, MediaGallery dialog,
PhotoGallery initial count, header mobile menu sheet.

Forms, honestly: ContactSection submit needs a host callback and does
nothing in a static render; ContactSectionConnected only shows a toast;
DeclaredForm needs a host API for its field definitions and submission.
The landing shows their visuals and states; real submission is out of scope.

Data bindings: collection/document bindings with query (limit, orderBy,
orderDirection, where ops) exist in schema; in a static build with no host
data source, sections must render from inline `props.items` where supported.
Binding-driven rendering is demonstrated only if the build proves it with
synthetic local data; otherwise it is recorded as a gap, not faked.

Deploy/CLI: `botanarede build` renders site.json to out/ (index per route,
404.html, robots.txt, sitemap.xml, cms-release.json); `botanarede dev`
serves locally with rebuild on site.json change; deploy planning is pure
(githubPagesAdapter, gaps reported). No hosted PR preview exists.

Out of scope (unverified or not declarative): fontFaces/background assets via
CLI, DeclaredForm submission, ContactSection submission, behavior handlers,
animation props beyond the carousel crossfade, dead props (EventGrid.columns,
EventGrid.theme, RadarSection.columns), props read by runtime but outside
contracts (MarkdownPage.content and friends) unless a build proves them.

## Isolation and test link

- Implementation happens on one dedicated branch, `feat/botanarede-landing`,
  based on main. Main and every other repository stay untouched. One atomic
  commit per task, one task at a time, in order.
- The landing lives in its own document, `landing/site.json`, plus a small
  `landing/` folder for synthetic assets if needed, so the existing
  hello-world site.json is never modified. Build output goes to a separate
  folder (`botanarede build --output landing-out` from the landing folder).
- Per-task public link: not possible with current infrastructure (Pages
  deploys main only, no PR preview, no workflow changes without owner
  approval). Closest testable alternative, used by every task: run
  `botanarede dev` in `landing/` and open the local preview, or build and
  serve `landing-out/` with any static server. Each task ends with the exact
  command and the screenshot/print checklist. If the owner later approves a
  preview workflow or a dedicated Pages path, tasks gain a public link
  without changing content.

## Non-goals

No SDK changes. No new dependencies beyond the vendored tarball and zod.
English only. No mentions of buyers or accounts of any kind. Synthetic data
only (example.com, invented names and prices). No secrets, hosts, or
account names. No workflow or settings changes.

## Tasks

Each task: one atomic commit `feat(landing): <task title>`, files under
`landing/` only unless stated, validation by screenshot/print plus the local
preview command `cd landing && botanarede dev` (or build + static serve).

### Task 1 — Scaffold and site chrome
Goal: landing document that builds, with header, nav, footer, floating
contact. Files: create `landing/site.json`, `landing/package.json` (scripts
mirroring the root consumer, SDK from the same vendored tarball path).
Declarative inputs: site title/description/locale en/timeZone, nav,
menuLinks, menuLabel/closeLabel, logo, colors (8 base + accent2), layouts
with main/footer/header slots, one page route /, SiteFooter props
(brandName, tagline, quickLinks, social, hours, about, location),
FloatingContact (href, label, icon mail).
Acceptance: build passes; screenshot shows sticky header with nav, footer
with links/social/hours, floating button bottom-right; mobile width shows
menu button opening the sheet with menuLinks.

### Task 2 — HeroCarousel with crossfade
Goal: the one true animation, front and center. Files: `landing/site.json`.
Inputs: HeroCarousel slides (desktopImage, mobileImage, alt, caption),
overlay (title, tagline, ctaLabel, ctaHref, align), height, autoplay,
interval, arrows, prev/next labels. Images: synthetic placeholder URLs or
local SVG assets under `landing/assets/`.
Acceptance: screenshot at two moments shows different slides mid-crossfade;
arrows navigate; with prefers-reduced-motion emulated, autoplay pauses and
slides switch without fade. Print checklist names overlay text visible.

### Task 3 — TextMedia and CtaBanner, surfaces
Goal: content sections on contrasting surfaces. Files: `landing/site.json`.
Inputs: site.theme.surfaces primary/dark/light; TextMedia heading,
paragraphs, image, imagePosition left and right (two instances), tags,
links; CtaBanner title, lines, image, ctaLabel, ctaHref; section surface
primary, dark, light.
Acceptance: screenshot shows alternating image sides and three visibly
different surface backgrounds with readable contrast; tags and links render.

### Task 4 — EventGrid and RadarSection
Goal: date-driven collections with synthetic items. Files: `landing/site.json`.
Inputs: EventGrid heading, items (title, date, time, image, description,
location, link), emptyMessage, ticketLabel, locale, timeZone, moreLink;
RadarSection heading, limit, emptyMessage with inline data if the build
supports it, otherwise record the gap in the task notes.
Acceptance: screenshot shows event cards with formatted dates; empty state
variant (second page or feature-gated section, Task 11) shows emptyMessage.

### Task 5 — FaqAccordion and StructuredData
Goal: accordion interaction plus JSON-LD. Files: `landing/site.json`.
Inputs: FaqAccordion heading, items question/answer; StructuredData in
header slot (type Event, schemaData synthetic); site jsonLd entry.
Acceptance: screenshot shows one answer expanded, others collapsed; page
source contains FAQPage and Event JSON-LD blocks.

### Task 6 — AlbumGrid, MembersGrid, PhotoGallery
Goal: people and photo grids. Files: `landing/site.json`.
Inputs: AlbumGrid items (name, date, cover, link, order), viewLabel,
previewLabel; MembersGrid members (name, instrument, photo, instagram);
PhotoGallery sections with images (src, alt, thumb), initialVisibleCount,
columns.
Acceptance: screenshot shows album covers with labels, member cards, photo
grid truncated to initialVisibleCount with a way to reveal the rest.

### Task 7 — MenuList and MenuDisplay
Goal: priced list with tabs and a paged menu viewer. Files: `landing/site.json`.
Inputs: MenuList items (group, name, price, origin, description, image,
order), tabs, tabField, currency, locale, showImages, showDescription;
MenuDisplay pages (front, back, label), frontLabel, backLabel,
fullscreenLabel.
Acceptance: screenshot shows prices formatted in the chosen currency, tab
switch changes items; MenuDisplay flips front/back and fullscreen opens.

### Task 8 — LunchSection and MediaGallery
Goal: video and gallery dialogs. Files: `landing/site.json`.
Inputs: LunchSection heading, previewImage, videoUrl (synthetic sample file
or embed), videoKind, galleryImages, info, links; MediaGallery items
(title, poster, videoUrl).
Acceptance: screenshot shows preview and gallery; clicking a MediaGallery
item opens the dialog; video area renders without layout shift.

### Task 9 — ContactTabs, ContactTabsAdvanced, SectionDialog
Goal: tabbed panels with nested sections and a hash-opened modal.
Files: `landing/site.json`.
Inputs: ContactTabs tabs with nested sections, defaultTab; ContactTabsAdvanced
with tabGroupId; SectionDialog triggerLabel, title, closeLabel, prompt, hash,
nested sections.
Acceptance: screenshot shows active tab panel; URL hash selects the tab;
opening the page with the dialog hash shows the modal; close returns focus.

### Task 10 — Contact forms, honest states
Goal: form visuals and their real static behavior. Files: `landing/site.json`.
Inputs: ContactSection heading, email, location, fields (text, email, tel,
textarea, required, placeholder), submitLabel; ContactSectionConnected same
shape; DeclaredForm heading, submitLabel, successMessage, failureMessage
only if it renders without a host API, otherwise documented as gap.
Acceptance: screenshot shows both forms; connected form submit shows the
toast; notes state plainly that no submission leaves the browser.

### Task 11 — Feature flags, second page, SEO and 404
Goal: document-level capabilities. Files: `landing/site.json`.
Inputs: tenant.features with one on, one off; section.feature and
page.feature gates; second page route /about with seo description, keywords,
image, noindex variant page; site keywords, image, robotsDisallow,
robotsExtra, notFound title/message/homeLabel; MarkdownPage section.
Acceptance: screenshot shows gated section present and gated page absent
from output; sitemap.xml excludes the noindex page; robots.txt carries the
rules; unknown route shows the custom 404; MarkdownPage renders or is
recorded as a gap with build evidence.

### Task 12 — Theme proof: colors, fonts, deploy plan
Goal: close the loop on theming and deploy readiness. Files:
`landing/site.json`, `landing/README.md` (how to preview each task).
Inputs: site.theme.fonts heading/body stacks; a colors variant commit
showing accent2 in use; run deploy-plan against the landing output and
record gaps (expected: none for cleanUrls/notFound on GitHub Pages).
Acceptance: screenshot shows heading/body font stacks applied and accent2
visible; deploy-plan output recorded in the task notes with zero gaps;
README lists the preview command and the print checklist per task.

## Risks and open questions for the owner

1. Public per-task link needs either a preview workflow or a dedicated
   Pages path; both are owner decisions. Until then, local preview only.
2. DeclaredForm and data bindings may not render meaningfully without a
   host; tasks record gaps instead of faking them. Acceptable?
3. Synthetic images: local SVG placeholders (self-contained) or external
   placeholder URLs (prettier, third-party dependency)?
4. Should the landing eventually replace the hello-world home page, or stay
   an isolated test forever?
