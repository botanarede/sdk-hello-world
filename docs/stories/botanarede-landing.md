# Story: Botanarede landing v1 on the published SDK

Status: approved
Issue: #14
Persona: Product Manager (story), Developer (tasks)
SDK pin: the latest published `@botanarede/sdk` (0.1.5 or later) from the npm
registry at implementation time, exact (`--save-exact`), unchanged during the
story

## Story

As a developer evaluating Botanarede, I want one landing site that renders
what a single `site.json` and the published SDK can do, so that I can judge
the SDK from working examples instead of claims.

## Goal

Turn this site into the Botanarede landing: a short home and a handful of
detail pages that show, with working examples, what one `site.json` and the
published SDK render. The landing is also the place where the SDK's motion
options are explored as one coherent system. Only what the pinned SDK implements.
Nothing invented, nothing faked, no SDK changes.

## Decisions

These are final for this story.

| Topic | Decision |
|---|---|
| Location | The landing is this site. It replaces the current home in the root `site.json`; the current TextMedia plus CtaBanner page goes away. |
| Structure | A short home with anchors, plus Sections, Interactions, Playground, Forms, Start and Motion as menu routes. Depth comes from tabs, dialogs and show-more, not from long pages. |
| Language | English only. |
| Forms | The disabled static state with its notice is the demo. No host API, no fake success, no toast without a host. |
| Contact | One `mailto:` link to the organization's public contact address, with the mail icon. Until the maintainer supplies the address in review, the document carries the placeholder `mailto:CONTACT_ADDRESS_PLACEHOLDER@example.com`. No messaging app and no phone icon. |
| Dock | Out of scope. |
| Gaps | Anything that does not render in a static site becomes an issue in this repository and the page shows nothing in its place. |
| Images | Synthetic or generated only, no real people or brands. WebP, longest side at most 1600 px, at most 300 KB per file, metadata stripped. |
| Preview | Local preview per pull request: the build output served on 127.0.0.1 under `/sdk-hello-world/`, with screenshots at 1440 and 390 attached. GitHub Pages publishes from main only. |
| Roles | The contributing agent implements; the maintainer reviews and merges. |

## Verified facts

Checked on 2026-12-22 against the installed package
(`node_modules/@botanarede/sdk/dist`, version 0.1.4) and against a real
`botanarede build --base-path /sdk-hello-world/` of a throwaway document,
loaded in headless Chromium. Paths below are relative to `dist/`.
Line numbers are for 0.1.4; after the re-pin in Task 1 the implementer
re-checks each fact against the installed version and corrects the story in
the same pull request if one no longer holds.

### SDK 0.1.5 notes

Checked on 2026-12-23 against the SDK changelog for 0.1.5. Use these instead
of inventing options:

- `site.theme.layout.contentWidth` (integer px, 960 to 1600) puts the
  sections in a centred column; header and footer stay full width.
- EventGrid look props: `titleColor`, `cardTitleColor`, `cardTitleItalic`,
  `ticketButton: "block"`, `moreLinkVariant: "button"`. EventGrid also shows
  calendar, clock and map-pin icons before date, time and location.
- One href scheme allowlist for every component and chrome link: `http`,
  `https`, `mailto`, `tel` and relative links. The `mailto:` contact link
  passes it.
- `react-markdown` is an optional peer of `/render`: a page with a
  MarkdownPage section fails to build without it. If the build reports it
  missing, add it as a dependency in Task 1; that is the only allowed new
  dependency.
- 0.1.6 changes only operations and CLI behaviour (preview start and stop,
  exact pin in `init`); nothing on the page depends on it.

### Nested sections

- `render/index.mjs:6420-6442`: `renderSections` renders any type present
  in the runtime component map, inside a per-section error boundary. An
  unknown type yields a per-section render error. Nested sections are plain
  config: no feature gate and no binding.
- ContactTabs renders nested sections in its panels
  (`components/index.mjs:754`). Build check: a nested TextMedia and a nested
  MarkdownPage both rendered.
- SectionDialog renders nested sections (`components/index.mjs:3618`).
  Build check: the trigger opened a dialog holding a nested TextMedia and a
  nested PhotoGallery.
- ContactTabsAdvanced renders only the `content` string of a tab
  (`components/index.mjs:3150`); `sections` on its tabs are ignored. Build
  check: nested sections did not appear. Recorded as a gap.
- Tab sync works in a static site: two ContactTabsAdvanced with the same
  `tabGroupId` switched together on one click
  (`components/index.mjs:3039-3061`).

### MarkdownPage

- The body comes from `props.content` (`components/index.mjs:1760`) and is
  rendered through the engine's markdown renderer
  (`components/index.mjs:1778`, `render/index.mjs:7109-7116`).
- Build check: a fenced block rendered as
  `<pre><code class="language-json">` with no raw fence left in the page,
  both at top level and nested in a tab. The motion showcase can therefore
  state each configuration in a code block.

### Fixed and default labels

- PhotoGallery: the reveal button text is fixed, "Show more"
  (`components/index.mjs:2394`).
- MenuDisplay: `fullscreenLabel` defaults to "Fullscreen"
  (`components/index.mjs:2133`); `frontLabel` and `backLabel` default to
  "Show Front" and "Show Back" (`components/index.mjs:2255`).
- MembersGrid: `instrument` is printed as a plain text line under the name
  (`components/index.mjs:1967`), so it can hold any short role.
- AlbumGrid: `viewLabel` defaults to "View album" and `previewLabel` to
  "Preview" (`components/index.mjs:3387-3388`).

### Forms

- ContactSectionConnected without a host API renders its fields and submit
  button disabled, with the notice "This form is not available yet."
  (`components/index.mjs:2723`). Build check confirmed.
- DeclaredForm without a host API renders only an alert with the text
  "No API for this page" (`render/index.mjs:1974`, `render/index.mjs:6832`).
  Recorded as a gap; the landing does not place it.

### Feature filter, bindings, inline items

- A section whose `feature` is off or undeclared is left out, with a
  `SECTION_DISABLED` diagnostic (`render/index.mjs:163`). Build check
  confirmed.
- A page whose `feature` is off renders with an empty main
  (`render/index.mjs:139`), but its HTML file is still written and it stays
  in `sitemap.xml`, which filters only `noindex` (`render/index.mjs:1934`).
  Recorded as a gap; the landing does not rely on page gates.
- A section with a `binding` and no public data declaration fails the build
  with `binding_not_public`. Recorded as a gap; every collection on the
  landing uses inline props.
- RadarSection renders inline `items`. Build check confirmed.

### Motion

- Tokens (`motion/index.mjs:4-11`): durations fast 120 ms, base 200 ms,
  slow 320 ms; easings standard `cubic-bezier(0.2,0,0,1)`, enter
  `cubic-bezier(0,0,0,1)`, exit `cubic-bezier(0.3,0,1,1)`. They are fixed by
  the SDK and are not set from `site.json`.
- `site.theme.motion: "standard"` sets `data-cms-motion` on `<html>`
  (`render/index.mjs:7251`) and turns on hover and press, sheet, dialog,
  accordion and tab-panel transitions (`motion/index.mjs:50-55`).
- `reveal: "fade" | "rise"` wraps the section in `data-cms-reveal`
  (`render/index.mjs:6464`). The reveal is scroll-driven:
  `animation-timeline: view()` with range `entry 0% entry 60%`
  (`motion/index.mjs:63`), inside `@supports (animation-timeline: view())`
  and `prefers-reduced-motion: no-preference`, with a print reset
  (`render/index.mjs:929`). There is no per-section duration, delay, easing
  or stagger.
- Page transitions: `@view-transition { navigation: auto }` over the base
  duration, under `prefers-reduced-motion: no-preference`
  (`render/index.mjs:923`). Site-wide, not per page.
- HeroCarousel: `transition` fade, slide or none, `interval`, `autoplay`,
  and a pause and play button.
- Under `prefers-reduced-motion: reduce` all three durations become 0 ms.

### Static assets

- `botanarede build` writes only what the engine renders; it does not copy
  local image files. Root-relative URLs in the document get the base path
  prefix (`render/index.mjs:1681-1733`).
- Consequence: WebP files need one copy step after the build. This story
  adds `scripts/copy-assets.mjs` (copies `assets/` to `out/assets/`, Node
  built-ins only) and appends it to the `build` script, next to the existing
  `scripts/version.mjs` step. The document then references
  `/assets/<file>`. This is the only change outside `site.json`, `assets/`
  and the smoke check.

## Site map

| Route | Menu label | Purpose |
|---|---|---|
| `/` | Home | Hero, what it is, three anchored highlights, link cards to each detail page, call to action. |
| `/sections` | Sections | Content, collection and media section types, grouped in ContactTabs with nested sections. |
| `/interactions` | Interactions | Menu sheet, accordion, tabs with hash, dialogs, carousel controls, gallery show-more, menu viewer. |
| `/playground` | Playground | Two tab groups that switch together, each tab pairing a rendered example with its declaration in a code block. |
| `/forms` | Forms | The contact form in its honest static state and what a host adds. |
| `/start` | Start | Install, `init`, `dev`, `build`, and where to go next. |
| `/motion` | Motion | Named motion configurations side by side. |

Chrome on every page: header with nav and mobile menu sheet, SiteFooter,
FloatingContact with the mail icon and the placeholder `mailto:` link,
StructuredData in the header slot.

## Motion system

One rhythm for the whole site, using only what the pinned SDK declares (the
motion options are unchanged in 0.1.5):

- `site.theme.motion: "standard"` everywhere; page transitions come with it.
- Reveal vocabulary: `rise` for a section that opens a topic (a heading
  block or a hero follow-up), `fade` for the sections that continue it,
  none for chrome, forms and anything above the fold. Never two `rise`
  sections in a row.
- Carousel: `slide` only where the slides are a sequence, `fade` where they
  are alternatives; interval at least 6000 ms; pause button always present.
- No motion is added by hand: no custom CSS, no script.

The Motion page shows at least three named configurations, each a group of
sections with its own settings and a MarkdownPage code block that states
them:

| Name | Reveal | Carousel | Use |
|---|---|---|---|
| Calm | fade only | fade, 8000 ms | Reading pages. |
| Standard | rise to open, fade to continue | fade, 6000 ms | The site default. |
| Lively | rise on every other section | slide, 6000 ms | Short promotional pages. |
| Still | none (reference) | none, autoplay off | What `motion: "none"` and reduced motion look like. |

Always: content readable without JavaScript, under
`prefers-reduced-motion` and in print; no layout shift.

Effects that the pinned SDK does not declare (parallax, scrubbed timelines across
elements, sticky choreography, linked counters, reveal stagger and
per-section timing) are not built here. Each becomes a proposal issue in
`botanarede/sdk` titled "Motion proposal: <name>", with the desired
declaration shape, the CSS mechanism, the reduced-motion and no-JavaScript
fallback, and a short demo description.

## Tasks

One pull request per task, in this order, each on a branch
`agent/14-<slug>` from main. Each starts only after the previous one is
merged.

Checks for every pull request: `pnpm install --frozen-lockfile`,
`pnpm build` and `pnpm smoke` exit 0; `pnpm deploy-plan` reports no gaps;
local preview under `/sdk-hello-world/` with screenshots at 1440 and 390;
no console errors and no failed requests; every image at most 300 KB.

### Task 1 — Home and chrome (`agent/14-home`)

Files: `site.json`, `assets/`, `scripts/copy-assets.mjs`, `package.json`
(SDK pin and build script), `pnpm-lock.yaml`, `scripts/smoke.mjs` (expected home text), `README.md`
(only if the run steps change).
Content: re-pin `@botanarede/sdk` from 0.1.4 to the latest published version,
exact; site title, description, colors, surfaces, optional
`site.theme.layout.contentWidth`, nav and menu links;
home with HeroCarousel, TextMedia, anchored highlights, link cards,
CtaBanner; SiteFooter, FloatingContact, StructuredData. Routes that are not
built yet stay out of the nav until their task lands.
Acceptance: `package.json` pins the latest published SDK exactly; the old
home is gone; header, footer and floating contact
render on desktop and mobile; the menu sheet opens; hero images load from
`/sdk-hello-world/assets/`; smoke asserts the new home heading.

### Task 2 — Sections (`agent/14-sections`)

Files: `site.json`, `assets/`.
Content: TextMedia (both image sides), CtaBanner, MarkdownPage, EventGrid
(with its 0.1.5 look options where they fit),
RadarSection with inline items, AlbumGrid, MembersGrid, MenuList,
LunchSection, MediaGallery, grouped in ContactTabs panels with nested
sections; surfaces primary, secondary, dark and light in use.
Acceptance: every listed type renders with synthetic content; each tab
shows its nested sections; no render error boxes.

### Task 3 — Interactions (`agent/14-interactions`)

Files: `site.json`, `assets/`.
Content: FaqAccordion, ContactTabs with hash, SectionDialog with nested
sections and hash, HeroCarousel with arrows, dots and pause, PhotoGallery
with show-more, MenuDisplay with flip and fullscreen, AlbumGrid preview.
Dialogs are the components' own; no behaviour dispatch for dialogs or
fullscreen media.
Acceptance: each interaction works by mouse and keyboard; focus returns to
the trigger when a dialog closes; the page reads in order without
JavaScript.

### Task 4 — Playground (`agent/14-playground`)

Files: `site.json`.
Content: two ContactTabsAdvanced with the same `tabGroupId`, text content
only (see the gap above); beside them, MarkdownPage code blocks with the
declaration of each example; a ContactTabs group pairing rendered sections
with their JSON.
Acceptance: selecting a tab in one group selects it in the other; code
blocks render as code; nothing on the page claims live editing.

### Task 5 — Forms (`agent/14-forms`)

Files: `site.json`.
Content: ContactSection with the mail link and the field set;
ContactSectionConnected in its disabled static state with its notice; a
short MarkdownPage on what a host API adds. No DeclaredForm.
Acceptance: fields and submit are disabled with the notice visible; no
success message or toast appears; the only contact route is the `mailto:`
placeholder.

### Task 6 — Start (`agent/14-start`)

Files: `site.json`.
Content: MarkdownPage with install and the four CLI commands in code
blocks, FaqAccordion for first questions, CtaBanner to the public
repository and the package page.
Acceptance: commands match the SDK README of the pinned version; every external link
resolves.

### Task 7 — Motion showcase (`agent/14-motion`)

Files: `site.json`, `assets/`.
Content: the configurations in the table above, each with its code block;
reveal applied across the other pages according to the motion system.
Together with this task: the motion proposal issues in `botanarede/sdk`.
Acceptance: at least three named configurations; with reduced motion
emulated, with JavaScript off and in print preview every section is
visible and nothing shifts; with `motion` removed from the theme no
section animates.

## Recorded gaps

Each is an issue in this repository; the landing shows nothing in its
place.

1. DeclaredForm needs a host API and shows only an alert in a static site.
2. Binding-driven sections fail the static build without a public data
   declaration.
3. ContactTabsAdvanced ignores nested sections in its tabs.
4. A page disabled by its feature is still written and listed in the
   sitemap.
5. The build does not copy local image files to the output.

## Non-goals

No SDK changes. No new dependency, except `react-markdown` when the pinned
SDK needs it for MarkdownPage (see the 0.1.5 notes). No host API. No workflow or settings
changes. No real people, brands, customers, prices or metrics.
