# DESIGN.md (v2, "Highway at night")

The design system of the AIT Lab website. Read it before changing a page. Tokens live in `src/styles/tokens.css`, shared components in `src/components/ui/` and `src/components/site/`. If a shared component does not fit, extend it with a prop or variant instead of copying it.

Reference page: `src/app/theses/page.tsx` with `src/components/theses/`.

## 1. Direction

A research lab site for transportation agencies and researchers, in a cinematic "highway at night" language: asphalt darks, retroreflective sign yellow, sage guide-sign panels with dark inset borders, big condensed sign type, and one real 3D scene on the home hero.

- Character: bold, nocturnal, exact. Dark is the default theme. Light ("daylight concrete") must look just as finished.
- Hierarchy comes from size contrast: huge display type against small calm body text. No uppercase tracked micro labels. At most one small mono label per three sections.
- Signature: the route shield on every project, and the sage guide sign with a bold arrow (two or three per page at most).
- Dials. Home and /research: variance 8, motion 7, density 3. Inner pages: variance 6, motion 4, density 5.

## 2. Color tokens

Raw values on `:root` (light) and `.dark` (night) in `src/styles/tokens.css`, exposed to Tailwind (`bg-bg`, `text-ink`, `bg-sign`, ...). The default Tailwind palette is removed. `next-themes`: `attribute="class"`, `defaultTheme="dark"`, `enableSystem={false}`; `<html>` ships with class `dark` so there is no flash and no-JS users see night.

| Token | Dark | Light | Use |
|---|---|---|---|
| `bg` | `#0C0D0F` | `#EFEEEA` | Page |
| `surface` | `#15171A` | `#F8F7F4` | Cards, bands, footer |
| `raised` | `#1E2024` | `#FFFFFF` | Menus, sheets, hovered cards |
| `ink` | `#F3F2ED` | `#101113` | Primary text |
| `ink-2` | `#B3B6BB` | `#43474D` | Secondary text |
| `ink-3` | `#868B93` | `#5A5F67` | Meta, captions |
| `line` | ink at 9% | ink at 12% | Hairlines |
| `line-strong` | `#6B7078` | `#80858C` | Control borders (3:1) |
| `paint` | `#FFC72C` | `#FFC72C` | Accent fill (with `on-paint` text) |
| `paint-hover` | `#FFD75E` | `#FFD75E` | Hovered accent fill |
| `on-paint` | `#101113` | `#101113` | Text on `paint` |
| `paint-ink` | `#FFC72C` | `#7A5B00` | Accent as text, stroke, underline |
| `sign` | `#798E87` | `#798E87` | Guide-sign sage fill (surface only) |
| `sign-hover` | `#899D96` | `#899D96` | Hovered sign |
| `sign-ink` | `#101113` | `#101113` | Text and border on `sign` |
| `ongoing` | `#6FCF8F` | `#1F6B3A` | Status text and dot, always with a label |
| `completed` | `#B3B6BB` | `#43474D` | Status text and dot, always with a label |

Rules:
- Yellow is the one accent. Never yellow text on light backgrounds: use `paint-ink`.
- Sage is a surface for guide signs and `Section tone="sign"` bands only. Never for buttons or small chrome. Inside a sign band, text tokens are re-pointed (`.sign-scope`), so `text-ink`, `border-line` and `Button` all stay legible.
- No gradients between hues, no glows, no colored shadows, no blur, no glass. Depth comes from surface steps and hairlines. The one shadow, `shadow-menu`, is empty in dark.
- Sponsor colors appear only in charts and `SponsorTag`, next to a text label.
- The site footer's asphalt and chalk colors are fixed hex values by design: the footer looks the same in both themes, so it does not use theme tokens.
- Brand file colors (`brand-ink`, `brand-paper`, `brand-yellow`, `brand-white`) are fixed in both themes. They are only for showing the logo files on `/brand` on the background each file is made for.

### Contrast (WCAG AA, computed with a node script; text needs 4.5, UI parts 3)

| Pair | On `bg` | On `surface` | On `raised` |
|---|---|---|---|
| Dark `ink` | 17.35 | 16.02 | 14.55 |
| Dark `ink-2` | 9.56 | 8.83 | 8.02 |
| Dark `ink-3` | 5.67 | 5.24 | 4.76 |
| Dark `paint-ink` | 12.46 | 11.51 | 10.45 |
| Dark `ongoing` | 10.18 | 9.40 | 8.54 |
| Dark `completed` | 9.56 | 8.83 | 8.02 |
| Dark `line-strong` (UI) | 3.90 | 3.60 | 3.27 |
| Light `ink` | 16.27 | 17.63 | 18.89 |
| Light `ink-2` | 8.05 | 8.72 | 9.35 |
| Light `ink-3` | 5.54 | 6.00 | 6.43 |
| Light `paint-ink` | 5.44 | 5.90 | 6.32 |
| Light `ongoing` | 5.61 | 6.08 | 6.52 |
| Light `completed` | 8.05 | 8.72 | 9.35 |
| Light `line-strong` (UI) | 3.20 | 3.47 | 3.72 |

`on-paint` on `paint`: 12.11. `sign-ink` on `sign`: 5.43 in both themes. On `sign-hover`: 6.59. `paint` on dark `bg`: 12.46. Light `ink-3` was `#5E636B` in the direction; `#5A5F67` gives margin on `bg`.

## 3. Type

Fonts via `next/font/google`, self-hosted: **Barlow Condensed** 600/700 (`font-display`, `--font-barlow`), **Overpass** 400/500/600/700 (`font-sans`, body and UI), **Overpass Mono** 400/500 (`font-mono`, figures, dates, meta). Barlow is based on California highway signage.

Display scale (utility classes in `globals.css`; tight leading, slight negative tracking only at large sizes; headings `text-wrap: balance`, paragraphs and list items `text-wrap: pretty`):

| Class | Size (mobile to desktop) | Leading | Use |
|---|---|---|---|
| `type-hero` | 56 to 148px | 0.9 | Home hero, footer line |
| `type-h1` | 48 to 112px | 0.92 | PageHeader H1 (default) |
| `type-h1-md` | 40 to 72px | 0.96 | PageHeader H1 for long titles |
| `type-h2` | 36 to 64px | 0.98 | Section headings |
| `type-h2-md` | 32 to 48px | 1.0 | List-entry titles with long text |
| `type-h3` | 24 to 32px | 1.05 | Sub headings |
| `type-card` | 22 to 26px | 1.1 | Card titles |
| `type-stat` | 56 to 112px | 0.9 | Big numbers (tabular) |
| `type-stat-md` | 40 to 64px | 0.95 | Inner-page numbers |
| `type-lead` | 18 to 22px | 1.5 | Intro paragraphs (ink-2, balanced) |
| `text-body` / `text-small` / `text-meta` | 16 to 17 / 14 / 12 to 13 | | Body, labels, mono meta |
| `meta` | utility | | `font-mono text-meta text-ink-3`, tabular |
| `tabular` | utility | | Tabular lining figures on any number column |

Legacy aliases `text-display`, `text-h1`, `text-h2`, `text-h3` still work and resolve to display type (`text-h2` is now 36 to 64px, so check older pages for overflow). Sentence case everywhere.

## 4. Space, shape, layout

- 4px grid for all spacing. Section spacing: `Section spacing="page"` is 56 to 80px, `"home"` is 80 to 128px.
- `Container`: max 1440px (`wide`: 1920px for media rows, `narrow`: reading width). Gutters 16px, 24px from `sm`, 32px from `lg`. Nav, footer and every page share it, so left edges align.
- Radius: chrome is 4px (buttons, inputs, cards, `rounded`). Chips are pills (`rounded-full`). Guide signs are 14px (`rounded-sign`). Route shields have their own shape. Status and sponsor swatches are the one exception: 2px or 3px radius, matching their 12px square size.
- Breakpoints: nav switches at `lg` (1024px); filter bar groups collapse into a "Filters (n)" button and bottom sheet below `lg` (1024px).

### Layout families (mix them; vary rhythm down a page)
1. **Full-bleed band**: `<Section tone="surface">` or `tone="sign"` (rare). Put a `Container` inside.
2. **Asymmetric split**: 12-col grid, 7/5 or 5/7 (`lg:grid-cols-12`, `lg:col-span-7`). Text left, media or sign right.
3. **Big-number row**: three or four `BigStat` in a grid, with display numbers.
4. **Uniform card grid**: `grid sm:grid-cols-2 lg:grid-cols-3 gap-5` of `Card` (equal height, see section 10).
5. **Media-led entry**: large image (5 cols) plus display title and actions (7 cols), as in `ThesisEntry`.
6. **Guide-sign panel**: `GuideSign size="lg"` as a closing call to action. Two or three per page at most.
7. **Horizontal scroll-snap row** for timelines and galleries, with visible edges bleeding to the gutter.

## 5. Icons

Phosphor, bold weight for every arrow and control (signs use bold arrows), regular elsewhere, 18 to 20px, in the text role color. Arrow sizes by role: 14px for the external-link marker in text and meta (`TextLink`, version chips), 16px for inline "Read the story" style arrows, 18px in buttons, 20px for carousel controls, 28px trailing a `RowLink`. The footer's display-sized arrows are deliberate. Import from `@phosphor-icons/react/dist/ssr`. `aria-hidden="true"` on decorative icons. No emoji, no lucide.

## 6. Motion

- One easing: `cubic-bezier(0.16, 1, 0.3, 1)` (`ease-road`). Feedback 150ms, state 300ms, entrance 600ms.
- Hover changes color or surface. Buttons press 1px (`active:translate-y-px`). Arrow icons in buttons and signs slide 2px. Card images zoom at most 1.03 inside their frame. Never scale a card.
- `Reveal` and `RevealStagger`: fade and rise 24px, 600ms, once. The content is in the server HTML and visible without JS. After hydration only elements below the fold at mount are hidden and then revealed by IntersectionObserver; elements on screen, above the viewport, under reduced motion, or in automated browsers are never hidden. An element the user jumps clean past (End key, anchor link) is revealed by one shared passive scroll listener that exists only while something is pending (IntersectionObserver alone never reports it). Use them on any section.
- `BigStat` numbers count up once on enter (motion `animate`); server HTML has the final value.
- Header scroll bar uses motion `useScroll`. Never write scroll listeners; use IntersectionObserver or `useScroll`.
- `prefers-reduced-motion` collapses all transitions in `globals.css`.

## 7. Road elements

1. **Route shield** (`RouteShield`): project numbers only.
2. **Centerline** (`Centerline`, `centerline` and `centerline-thick` utilities, TextLink hover underline, nav active state, header scroll bar, PageHeader bottom divider).
3. **Guide sign** (`GuideSign`, `Section tone="sign"`): rare, two or three per page.

## 8. Components

All in `src/components/ui/` (server unless marked client). Import each from its own file.

### Container, Section
```tsx
<Section spacing="home" tone="surface"><Container>...</Container></Section>
```
`Section` props: `spacing?: "page" | "home" | "none"`, `tone?: "bg" | "surface" | "sign"` (bands run full-bleed), `rule?` (hairline above, `bg` tone only), `id?`, `labelledBy?`. `Container` props: `as?`, `narrow?`, `wide?`, `className?`.

### PageHeader
```tsx
<PageHeader
  title="Theses and dissertations"       // the one H1, huge display type
  intro="One or two sentences."          // ink-2, 60ch max, balanced
  meta={<BigStat size="md" value={5} label="theses" />}
  actions={<Button href="/x">Open</Button>}
  breadcrumbs={[{ name: "Projects", path: "/projects" }]}
  lead={<RouteShield number="0-7301" size="lg" />}
  titleSize="md"                          // optional; auto when the title is over 48 characters
/>
```
80px top padding at desktop, a dashed centerline divider at the bottom. Includes its own `Container`. Every page has exactly one.

### Button
```tsx
<Button href="/projects" iconEnd={<ArrowRight size={18} weight="bold" aria-hidden="true" />}>Projects</Button>
<Button variant="secondary" href="/a.pdf" iconStart={<DownloadSimple size={20} weight="bold" aria-hidden="true" />}>Thesis (PDF)</Button>
<Button variant="on-sign">Inside a sign band</Button>
```
Props: `variant?: "primary" | "secondary" | "ghost" | "on-sign"`, `size?: "md" | "lg"` (48 / 56px), `iconStart?`, `iconEnd?`, `href?`. External links get `target="_blank"` and a screen-reader-only "(opens in a new tab)". Primary is the yellow fill with near-black bold text; secondary is a 2px hairline that turns ink on hover. One primary per view if you can.

### TextLink, Breadcrumbs
`<TextLink href>` underlines in `paint-ink`, dashed on hover; external adds an arrow and "(opens in a new tab)". `<Breadcrumbs items={[...]} />` prepends Home.

### GuideSign
```tsx
<GuideSign href="/research" title="Read about the research" arrow="right" size="lg" titleAs="h2">
  Research areas, funded projects and paper stories.
</GuideSign>
<GuideSign href="mailto:x@y.edu" title="x@y.edu">Address lines</GuideSign>
<GuideSign title="Static sign" arrow={null}>No link</GuideSign>
<GuideSign fill bodyClassName="max-w-[40ch]" title="Equal height">Body</GuideSign>
```
Sage panel, 14px radius, 2px dark border inset 8px, dark text, bold Phosphor arrow (`"up-right"` default with `href`, `"right"`, `"up"`, or `null`). Sizes `sm`, `md`, `lg`. With `href` the whole sign is one link with a focus ring: do not put links in its children. `titleAs` renders the title as `p` (default), `h2` or `h3`. `fill` stretches the sign to its parent's height (equal-height rows), `bodyClassName` styles the body wrapper (for example a max width). Two or three per page.

### BigStat, Stat
```tsx
<BigStat value={91} label="funded projects" source="projects.json, 2026" />   // type-stat, counts up
<BigStat size="md" value={5} label="theses" suffix="+" />
<Stat value={33} label="on the road now" />                                    // same, inner-page size
```
`value` is a number (counts up on enter) or a string/node (shown as is). `label` is required; `source`, `suffix` optional. Never invent numbers.

### Card, CardMedia, CardFooter, CardLink
```tsx
<Card as="li" interactive media={<CardMedia src={p.image} alt="" aspect="16/10" fallback={<RouteShield number={p.number} initials="TD" size="lg" />} />}>
  <h3 className="type-card clamp-3"><CardLink href={`/projects/${p.slug}`}>{p.title}</CardLink></h3>
  <p className="mt-3 text-small text-ink-2 clamp-3">{p.description}</p>
  <CardFooter><StatusTag status={p.status} /><span className="meta">{p.number}</span></CardFooter>
</Card>
```
`Card` is a full-height flex column (`h-full`), surface with hairline, 4px radius; `media` is an optional edge-to-edge image area; `interactive` adds hover (raised surface, stronger border). `CardMedia` props: `src?`, `alt?`, `width?`, `height?`, `aspect?: "16/10" | "4/3" | "4/5" | "1/1"` (default 16/10), `sizes?`, `priority?`, `fallback?`, `objectPosition?` (CSS object-position for crops, for example `"50% 20%"`), `fit?: "cover" | "contain"` (default cover; contain shows the whole image with 12px padding for diagrams and does not zoom on hover). Without `src` it shows the fallback (a shield, initials) or the logo mark on asphalt, at the same aspect ratio. `CardFooter` pins to the bottom (`mt-auto`). `CardLink` stretches over the card; one per card; other links in the card need `relative z-10`.

### Stretched links, RowLink, SortHead, NewTabNote, signFrameClass
```tsx
import { stretchedLinkClass, stretchedRowLinkClass } from "@/components/ui/card";
<Link href={url} className={stretchedLinkClass}>Title</Link>      // inside any `relative` Card
<Link href={url} className={stretchedRowLinkClass}>Title</Link>   // inside a `relative` row with square corners
<ul className="border-t-2 border-line-strong">
  <li><RowLink href="/a.pdf" icon="download" title="2025" meta={<span className="meta">PDF, 1 MB</span>} /></li>
  <li><RowLink href="/x" icon="right" band="surface" title="TRB" meta={<span className="text-body text-ink-2">Schedule</span>} /></li>
</ul>
<SortHead label="Year" dir="asc" onToggle={...} align="end" />
<a href={url} target="_blank" rel="noopener noreferrer">Name<NewTabNote /></a>
<div className={cn("relative rounded-sign bg-sign", signFrameClass)} />
```
- `stretchedLinkClass` / `stretchedRowLinkClass` (in `card.tsx`) stretch a link's `::after` over its positioned parent and draw the focus ring inside the edge (2px ink outline at -2px offset plus a 4px yellow inset). The row variant has no corner radius. `CardLink` is `stretchedLinkClass` on a link, and also accepts external hrefs (new tab plus `NewTabNote`). Never hand-write these classes.
- `RowLink` (`row-link.tsx`): a full-width list row with a title, optional meta line and a 28px bold trailing icon (`"right"` internal, `"up-right"` external, `"download"` files) that nudges 2px on hover. The list wrapper is a `ul` with `border-t-2 border-line-strong`. `band` says which band the list sits on (`"bg"` default, `"surface"`) so the hover is one step above it. Internal hrefs use `next/link`, external open in a new tab with `NewTabNote`, files and `mailto:` use a plain anchor.
- `SortHead` (`sort-head.tsx`): the sortable column head button (label, 14px direction arrow, sr-only "sorted ascending" copy, presses 1px). `dir` is `"asc" | "desc" | null`; put `aria-sort` on the header cell and keep the column-to-sort mapping in the list.
- `NewTabNote` (`new-tab-note.tsx`): the one sr-only " (opens in a new tab)" span. Button, TextLink and GuideSign add it themselves; add it by hand only inside a custom external link. Never write the phrase out.
- `signFrameClass` (`guide-sign.tsx`): the dark inset border of a guide sign (inset 8px, 2px, 8px radius). Use it on any sage panel (footer signs, citation box); `signFrameShapeClass` is the same geometry without a color, for the yellow course badge.

### Chip, FilterBar, SearchField (client)
```tsx
<FilterBar
  search={{ key: "q", label: "Search projects", placeholder: "Title, number or sponsor" }}
  groups={[
    { key: "status", label: "Status", allLabel: "All", options: [{ value: "ongoing", label: "Ongoing", count: 33 }, { value: "completed", label: "Completed", count: 58 }] },
    { key: "sponsor", label: "Sponsor", mode: "multi", options: [{ value: "txdot", label: "TxDOT", count: 24 }, ...] },
  ]}
  sort={{ key: "sort", options: [{ value: "new", label: "Newest" }, { value: "old", label: "Oldest" }] }}
  summary={`${shown} of ${total} projects`}
/>
```
A compact sticky toolbar (sticks at `top-16`, solid backing with a hairline): search at left (48px, clear button, 200ms debounce into the URL), then one control per group: a dropdown button showing the active count ("Sponsor · 2") for groups with more than 3 options, an inline segmented control for 3 or fewer (or for any group with `segmented: true`, for a few short labels such as conference days; `dropdown: true` forces a dropdown to keep a long toolbar on one line). Dropdown is a listbox popover: arrows, Home/End, Space or Enter toggle, Escape closes and returns focus, Tab leaves. `allLabel` adds an "All" option that clears the group (use it instead of custom chip groups). `sort` is a compact dropdown on the right; picking `defaultValue` (first option unless set) removes the param, and sort is not an "active filter". Under the toolbar: `summary` (aria-live), removable active chips ("TxDOT x") and "Clear all"; the row is hidden when there is no summary and nothing is active. Below `lg` the groups collapse into one "Filters (n)" button opening a bottom sheet with all groups and a "Show 24 results" button (the number is read from the start of `summary`). Props `groups`, `search`, `sort`, `summary`, `sticky?` (default true), `className`. Keep the list in the same parent as the bar so sticky works. Read state with `useFilterParams()` as before; the list still needs its own `<Suspense>`.

`Chip` (`pressed`, `count`, `href`, `onClick`) is a 44px pill; pressed is yellow with dark text and `aria-pressed`. `SearchField` (`label`, `value`, `onChange`) is 48px. The site palette owns the `/` and Cmd/Ctrl+K keys (`SiteSearch` in the nav); do not add keyboard shortcuts.

### RouteShield
```tsx
<RouteShield number="0-7301" band="TXDOT" size="md" />          // sm 32, md 48, lg 96px tall
<RouteShield number="FHWA-HRT-21-105" band="FHWA" size="lg" />  // wide shield, two lines
<RouteShield number="0-7301" paint size="lg" />                  // yellow body, once per view
<RouteShield number="0-7301" tone="authentic" band="TXDOT" size="lg" />  // real blue and red, project hero only
<RouteShield initials="TD" />                                    // blank: sponsor initials, dashed rim
```
Real Interstate geometry (public domain): a rim, a top band and a body. Two fixed proportions only: standard 1:1 (up to 3 characters) and wide 1.25:1 (4 or more), scaled uniformly, never stretched. Long numbers break into two lines at a hyphen, slash, dot or space nearest the middle, each line auto-fitted. `band` is a short sponsor label (uppercase, up to 12 characters) on the yellow band. The accessible name is "Project 0-7301". When wrapped in a link, give the link the focus ring and hover state (the shield itself does not change).

### StatusTag, SponsorTag
Fixed 24px height, 12px square swatch, text always visible. Ongoing is a filled green square, completed a yellow check mark (`paint-ink`).

### LaptopFrame
```tsx
<Card interactive media={<LaptopFrame src={tool.image} alt="Screenshot of the X tool" tone={tool.tone} />}>
```
A drop-in for `CardMedia` when the image is a screenshot of software (tool cards). A laptop built in real CSS 3D (`preserve-3d`, perspective on the stage, seen from slightly above), sized in container units: a lid (even bezel, camera notch, 16:10 screen) reclined 6 degrees, and a base slab hinged to it with a flat top (keyboard well, trackpad), a front face and two side faces of the same thickness, over a flat ground shadow mixed from the bezel colour. At rest the laptop is turned 22 degrees on Y (right side receding). The 16:10 stage is one of six muted tones (`--stage-0` to `--stage-5`: sage, sand, slate, clay, mist, concrete), tuned per theme; `spreadTones()` in `src/components/tools/tool-item.ts` keeps touching cards from matching. Hover (inside a Card): the laptop turns square to the viewer (700ms, soft ease; the one sanctioned hover motion in the system, an exception to section 9), the screen wakes from slightly dimmed to full brightness, the stage deepens a step, and one band of light (`--device-sheen`) crosses the glass once. Reduced motion shows it square, with no turn and no sheen. Device colours are tokens: `device-bezel`, `device-body`, `device-edge` (silver in daylight, space grey at night). Props: `src?`, `alt?`, `width?`, `height?`, `sizes?`, `priority?`, `tone?`, `fallback?`, `badge?` (pinned to the stage's top-left corner, used for the project shield), `className?`. Not for photos or diagrams.

### Figure, Prose, Centerline, EmptyState, Skeleton, JsonLd
`Figure` reads the real image size (`src`, `alt`, `caption?`). `Prose` styles Markdown output in both themes: 68ch, lead first paragraph, display headings with a dashed rule over each H2, centerline bullets, yellow-bar blockquote. `Centerline` (`tone`, `thick`). `EmptyState` (`title`, `description`, `action`). `Skeleton` is static, sized like the final content. `JsonLd` escapes `<`.

### Reveal, RevealStagger (client)
```tsx
<Reveal delay={0.1}><div>...</div></Reveal>
<RevealStagger className="grid gap-5 md:grid-cols-3" itemClassName="h-full">{cards}</RevealStagger>
```
See Motion. In grids give `itemClassName="h-full"` so cards stay equal height.

### Site chrome
`SiteNav` (64px solid bar plus 1px hairline, so 65px; the sticky FilterBar sits at `top-[65px]` from md up and is not sticky on phones; on phones the search icon sits beside the menu button in the closed header and the Research dropdown also opens with ArrowDown and moves with arrows, Home and End; logo with a condensed display wordmark, Overpass 500 links, active link has a dashed yellow centerline, `SiteSearch` trigger, theme toggle), `MobileMenu` (full-screen dark dialog, big display links), `SiteFooter` (a gantry with three guide signs for Research, The lab and Reports and events; the display "Write to the lab" line over a dashed lane line with the email and an address sign that opens the map; a shoulder strip with the copyright, Texas State link, social links and "Designed and built by Gaurab Chhetri · Credits · Report a problem", all inline links via `TextLink`), `ScrollProgress`, `ThemeToggle`, `Logo`. All mounted in `src/app/layout.tsx`; never render them in pages.

## 9. States (every interactive element, both themes, no layout shift)

- **Hover**: change color, fill or surface only. Never change border width (borders are already 2px on buttons and chips) or size. Links: underline goes from solid to dashed. Cards: surface goes to `raised`, border to `line-strong`; the card never moves or scales.
- **Focus-visible**: the global ring (2px ink outline, 2px yellow ring outside) is applied to everything. Do not remove it. A card's focus ring is drawn on its `CardLink`.
- **Row hover**: one surface step above its band: `surface` on a `bg` band, `raised` on a `surface` band (`RowLink` `band` prop).
- **Active (pressed)**: buttons, chips, dropdown triggers, sort heads and nav links move 1px down (`active:translate-y-px`).
- **Disabled**: 50% opacity, `pointer-events-none`; use the real `disabled` attribute.
- **Selected**: chips and segmented options are yellow with dark text, plus `aria-pressed` or `aria-selected` so color is never the only cue. Nav: `aria-current="page"` shows the dashed yellow underline.
- Touch targets are at least 44px (buttons 48px, chips 44px, inputs 48px, active-filter chips 36px).

## 10. Uneven content (titles of 20 or 120 characters, with or without image, number or description)

Every list must look good with the shortest and longest real data side by side.
1. Cards sit in a CSS grid (`grid gap-5 sm:grid-cols-2 lg:grid-cols-3`, default `align-items: stretch`). `Card` is `h-full flex flex-col`, so the row is equal height. Put meta and actions in `CardFooter` (`mt-auto`).
2. Image areas use `CardMedia` with a fixed `aspect` and `object-cover`. No image: the same-aspect fallback (RouteShield, initials or the logo mark on asphalt), never an empty box. Never let a source image set a card's height.
3. Titles get `clamp-2` or `clamp-3` and descriptions `clamp-3`. These classes set `line-clamp` and reserve the height (`min-height: Nlh`), so a one-line and a three-line title keep the meta aligned. `clamp-fit-2` and `clamp-fit-3` clamp without reserving. All use `overflow-wrap: anywhere`, so numbers like "FHWA/LA.11/487" wrap instead of overflowing. Long strings elsewhere get `break-words`.
4. Rows (projects, publications, news, alumni) share one column template (`grid-cols-[...]`) so columns align regardless of text length; text columns are `min-w-0`.
5. Chips, tags and shields have fixed heights and `min-w` and `whitespace-nowrap`, so short and long labels share a baseline. RouteShield handles 1 to 15 characters: the shape never stretches.
6. Missing fields hide the whole line (no "N/A"), but the slot's height stays when it carries alignment.

## 11. Banned patterns

Gradient text, purple, neon glows or colored shadows on chrome, glass or `backdrop-blur`, blur blobs, emoji, lucide, Inter, em dashes, exclamation marks, "cutting-edge", "innovative", "advancing", "state-of-the-art", fake numbers, div-based fake screenshots, scroll cues, section-number eyebrows, decorative dots, uppercase tracked labels (the shield band is the one uppercase place), italics for emphasis, whole-card scale on hover, looping animation outside the hero scene, pulsing skeletons, raw hex in components (use tokens; the shield uses fixed sign colors by design), a second accent color, title case headings, a second H1, skipped heading levels, links that say "click here".

## 12. Copy rules

First person plural, plain words. Headlines say what the lab does. Short labels. Numbers say what they count. Bios, descriptions, news and stories stay verbatim. Invent nothing.

## 13. Checklist before you open a pull request

- `npx tsc --noEmit` and `npx eslint` clean for your files.
- Both themes at 320, 390, 768, 1024, 1440 and 1920; no horizontal scroll; nav on one line at 1024.
- Hover and keyboard-focus every control; one H1, `buildMetadata`, breadcrumbs JSON-LD on detail pages, alt text on every image.
- Longest and shortest real data in every list; empty results; missing image or number.
- No banned pattern.

## 14. Data

Pages never read JSON directly. Use the typed loaders in `src/lib/data/`. See [src/lib/data/README.md](src/lib/data/README.md) for the full list and types. Loaders available now: `getProjects`, `getProject`, `getProjectSlugs`, `getOngoingProjects`, `getSponsors`, `getTools`, `getTool`, `getToolsForProject`, `getDirector`, `getTeam`, `getFellows`, `getPerson`, `getPersonSlugs`, `getAlumni`, `getNews`, `getNewsItem`, `getNewsArticles`, `getNewsSlugs`, `getStories`, `getStory`, `getStorySlugs`, `getTheses`, `getThesis`, `getCourses`, `getCourse`, `getTrbamPapers`, `getTrbamDays`, `getPublications`, `getImpactFactors`, `getImageSize`.

## 15. SEO

Every page, no exceptions:
- Metadata through `buildMetadata` from `@/lib/seo/metadata`. Static pages `export const metadata = buildMetadata({ title, description, path })`. Detail pages `export async function generateMetadata({ params })` that awaits `params` and returns `buildMetadata(...)`. The title is the page's own name; the root template adds " · AIT Lab". Description is plain, unique, one or two sentences.
- Exactly one H1 (PageHeader), headings in order, descriptive link text, alt text on every image.
- Detail pages render `Breadcrumbs` (through PageHeader) and `<JsonLd data={breadcrumbList([...])} />`.
- Structured data builders in `@/lib/seo/jsonld`: `organization()` (already in the layout), `person()`, `researchProject()`, `softwareApplication()`, `scholarlyArticle()`, `newsArticle()`, `course()`, `breadcrumbList(items)`. Render with `JsonLd`.
- Site constants (url, name, contact, address) in `@/lib/seo/site`. `siteUrl` comes from `NEXT_PUBLIC_SITE_URL`, fallback `https://ait-lab.vercel.app`.
- `sitemap.ts` and `robots.ts` are done. New detail routes need their slugs from a loader; the sitemap already reads projects, stories and news.
- Social cards: default card from the root `src/app/opengraph-image.tsx`. Per-route cards use a route-level `opengraph-image.tsx` using `src/lib/seo/og-card.tsx`.

## 16. Next 16 gotchas (Cache Components is on)

- Do not call `new Date()`, `Date.now()`, `Math.random()` or read the clock in a server component or `sitemap.ts` outside `'use cache'`. The footer year is a constant, `copyrightYear` in `src/lib/seo/site.ts`.
- `params` and `searchParams` are Promises: `const { slug } = await params`. Reading them is a runtime access; wrap the component that reads `searchParams` in `<Suspense>`. Prefer static routes with `generateStaticParams` (all slugs) so detail pages prerender.
- `useSearchParams()` needs a `<Suspense>` boundary above the client component, or the build fails. `FilterBar` has one built in; your list component needs its own.
- `usePathname()` suspends on routes with params that `generateStaticParams` does not cover, so the nav is inside a `<Suspense>` with a static fallback (already done).
- Remote data needs `'use cache'` with `cacheLife(...)`. Local JSON and `fs` reads at build time are fine in server components.
- No root `loading.tsx` (it would flash on every page). Use `Skeleton` inside the page next to the part that waits.
- `LayoutProps<"/">` and `PageProps<"/route">` are global types; no import.
- Custom `<script>` for JSON-LD is fine. `next-themes` handles the no-flash theme script; `<html>` has `suppressHydrationWarning`.
- Use `next/image` through `Figure`; do not use `<img>`.

## 17. Loading

No spinners, progress bars, percentages or shimmer. Loading is shown in the road language, and only when it is slow.
- **Next exit sign** (`components/site/route-sign.tsx`, mounted once in `app/layout.tsx`). A capture-phase click listener sees an internal link click; if the new route has not rendered after 150ms, a small guide sign (green `bg-sign`, 14px radius, inset white border, "Next exit" in Overpass 600 over the destination in Barlow Condensed, bold arrow) slides up at the bottom right. It leaves when `usePathname` changes, after at least 300ms on screen, so fast navigations never show it and slow ones never flicker. The destination is the section name, or the link text for a detail page (person, project) when it is 34 characters or fewer. `role="status"` announces "Loading Projects". `pointer-events: none`, safe-area aware, one line, `max-w` truncation on phones. Reduced motion: opacity fade, no slide. Bottom right because the home hero's "Rendering" pill sits bottom left.
- **Image placeholders**. `scripts/image-colors.mjs` (idempotent, `--force` to redo) stores each image's average colour in `src/data/image-manifest.json`; `getImageMeta(src)` returns it. `Figure` and `CardMedia` paint it as the reserved box background and `FadeImage` fades the image in over 300ms on load. The server HTML is fully visible (no opacity 0); after hydration only an image that has not finished loading is held at 0. Already-loaded images never flicker. Run the colour script after `optimize-images.mjs` when adding images.
- **`loading.tsx`**: none. Every route is prerendered, so a Suspense fallback would only add a flash on instant navigations. Add one only to a route with real dynamic or streamed work, and then use the sign language (a green panel with the page name), not a skeleton.

## 18. QA notes (shared system)

- FilterBar: filter changes use `router.replace`, so Back leaves the page rather than stepping through filters. The search box re-syncs when the URL changes from outside. The phone sheet locks page scroll and closes if the viewport grows to lg.
- Search palette: the placeholder is "Search the site" so it fits at 320px. A trigger inside the mobile menu closes the menu first (the page behind a modal dialog is inert), then opens the palette.
- Publications chart: bar counts show on hover and on focus (tap on touch). The page wraps it in a horizontal scroll region below 34rem.
