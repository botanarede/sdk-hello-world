# Botanarede Landing — isolated declarative showcase

An isolated test landing built only from the vendored SDK tarball
(`vendor/botanarede-sdk-0.1.3-147f15b.tgz`) and one declarative document,
`landing/site.json`. It describes the open source SDK and the self-managed
CMS platform with practical examples. English only, synthetic data only.

## Preview

```sh
cd landing
npm install
npm run dev        # local preview with rebuild on site.json change
```

Or build and serve the static output:

```sh
cd landing
npm install
npm run build      # writes landing/landing-out/
npx serve landing-out   # or any static server
```

Pages: `/` showcase, `/about` second page with SEO, `/lab` theme proof.

## Print checklist per task

1. Scaffold and chrome: sticky header with logo and nav, footer with links,
   social and hours, floating contact button; mobile menu sheet opens.
2. HeroCarousel: overlay title, tagline and CTA over slide 1; after about
   5 seconds slide 2 crossfades in; arrows switch slides; with
   prefers-reduced-motion, autoplay pauses and switching has no fade.
3. TextMedia and CtaBanner: alternating image sides, four visibly different
   surfaces (primary blue, secondary orange, dark, light), tags and links.
4. EventGrid and RadarSection: event cards with formatted dates; radar
   shows its honest empty state (it needs host data, none is faked).
5. FaqAccordion and StructuredData: one answer expanded, others collapsed;
   page source contains FAQPage and Event JSON-LD.
6. AlbumGrid, MembersGrid, PhotoGallery: covers with labels, member cards,
   photo grid truncated to the initial count with a reveal control.
7. MenuList and MenuDisplay: prices formatted in the declared currency,
   tabs switch items, menu flips front/back and fullscreen opens.
8. LunchSection and MediaGallery: preview and gallery render, a gallery
   item opens the dialog, no layout shift in the video area.
9. ContactTabs, ContactTabsAdvanced, SectionDialog: active tab panel shows,
   the URL hash selects the tab, the dialog hash opens the modal.
10. Contact forms: both forms render; the connected form shows a toast on
    submit; no submission leaves the browser in a static build.
11. Feature flags, second page, SEO and 404: gated section present, gated
    content absent, sitemap excludes the noindex page, robots.txt carries
    the rules, unknown routes show the custom 404, MarkdownPage renders.
12. Theme proof: identity colors visible (blue #178AC0, accent2 orange
    #EE7145, cloud #BDDCEF), headings in the declared serif stack, body in
    the declared sans-serif stack, on `/lab`.

## Theme and fonts, honestly

Colors and surfaces are declared once in `site.colors` and
`site.theme.surfaces`. Font stacks are declared in `site.theme.fonts`
(heading `serif`, body `sans-serif`) and emitted as `--cms-font-heading`
and `--cms-font-body`. Named webfonts are not used: `fontFaces` need asset
bytes supplied through the render input, there is no CLI surface for them in
this SDK version, and validation rejects named families without a face.
Generic stacks keep the proof honest. The same applies to theme
`background` assets.

## Deploy plan (recorded 2026-12-21)

Run against the landing build output with the repository deploy-plan script
(`node scripts/deploy-plan.mjs landing/landing-out`):

```text
deploy-plan: target=github-pages
deploy-plan: project=sdk-hello-world
deploy-plan: manifest files=10 routes=1 notFound=/404.html
deploy-plan: capabilities headers=false redirects=false proxy=false cleanUrls=true notFound=true
deploy-plan: gaps=0
deploy-plan: artifact outputDir=landing/landing-out environment=github-pages permissions pages=write,id-token=<redacted>
deploy-plan: plan files materialized=0
deploy-plan: ok
```

Zero gaps: cleanUrls and notFound are supported on GitHub Pages; headers,
redirects and proxy are not, and the landing declares none of them.
