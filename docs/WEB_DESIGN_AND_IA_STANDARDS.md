# Web Design & Information Architecture Standards

Design and information architecture standards for all websites in the `merkin` monorepo, grounded in **Nielsen Norman Group (NN/g)** usability research, the **U.S. Web Design System (USWDS)**, **W3C WAI** accessibility guidelines, and foundational graphic design principles.

---

## 1. Information Architecture & Navigation (NN/g + USWDS)

### Hubs Only — Never Leaf Articles in Global Navigation
- **Global navigation links exclusively to macro hub pages** (section indexes, distinct apps/products, media hubs, or evergreen institutional pages such as `About`).
- **Individual articles, blog posts, and milestone updates are terminal leaf nodes.** Do not hardcode individual `/posts/...` URLs into the global navbar or its dropdowns.
- Users discover leaf articles through hub pages (`/archive/`, `/updates/`), taxonomy filters (topic, generation, content type), contextual links, breadcrumbs, and site search.

### Structure, Hierarchy & Labeling
- **4 to 6 evergreen top-level hubs**: Keep primary navigation flat, scannable, and stable across releases. Publishing a new article or feature should not require editing the navbar.
- **Equal abstraction & mutual exclusivity**: Every top-level link must sit at the same conceptual tier and represent a distinct user intent. Do not place page-scroll anchors (`/#section`), single articles, and full section hubs side by side as peers.
- **Minimize dropdowns**: Only add a dropdown when a top-level hub genuinely owns multiple distinct sub-hubs (e.g., `Articles` → `Reference Library` and `Build Journal`). Never create multi-level cascading fly-out menus, never duplicate the parent link inside the dropdown, and never use dropdowns as a "misc" junk drawer.
- **Plain, user-centric labels**: Use short, universal nouns (`Articles`, `Gallery`, `About`, `Simulator`) that pass the out-of-context label test—a visitor should predict the destination from the word alone.

### Three-Zone Header Layout (USWDS)
Keep header roles visually and structurally separated:
1. **Identity (left)**: Brand wordmark / logo linking to `/`.
2. **Primary Navigation (center/main)**: Evergreen top-level hubs only.
3. **Utilities (right)**: Search, subtle external icon links (e.g., GitHub), and display/theme controls. Do not put promotional calls-to-action or star-begging links in the navbar.

### Orientation ("You Are Here")
- Always indicate the visitor's current location in global navigation:
  - Set `aria-current="page"` on links matching the exact current route.
  - Highlight the parent section (`data-nav-active="true"` + subtle visual indicator) when viewing a descendant page (e.g., highlight `Articles` while reading any `/posts/...` article).

---

## 2. Semantic HTML & Accessibility (W3C WAI)

- **Landmarks**: Wrap primary navigation in `<nav aria-label="Main">` (and mobile navigation in `<nav aria-label="Mobile">`) rather than generic `<div>` containers.
- **Lists**: Render navigation items inside semantic `<ul>` and `<li>` elements, including inside dropdown panels.
- **External links**: Always include `rel="noopener noreferrer"` alongside `target="_blank"`.
- **Keyboard & contrast**: Every nav item, dropdown, and utility button must be keyboard-reachable with visible focus styling and meet WCAG AA contrast (≥ 4.5:1 for normal text).

---

## 3. Graphic Design & Visual Rhythm

- **Visual hierarchy through restraint**: Primary navigation links should share a single consistent typographic weight, spacing rhythm, and baseline alignment. Utility icons belong on the trailing edge at lower visual prominence.
- **Optical cleanliness**: Avoid decorative Unicode symbols (`★`, emojis) inside navigation labels, avoid line-wrapping (`whitespace-nowrap`), and preserve generous negative space around the brand wordmark and nav cluster.
- **Responsive discipline**: Never hide desktop primary navigation behind a hamburger menu; on mobile viewports, keep the menu panel bounded to the viewport (`max-h-[calc(100vh-6rem)] overflow-y-auto`) and keep link count low enough to scan without fatigue.

---

## 4. Pre-Merge Navigation Checklist

Before changing any site's navbar or header:
- [ ] Does every top-level link point to an evergreen **hub** (no individual `/posts/...` articles or temporary promos)?
- [ ] Are sibling items mutually exclusive and at the same level of abstraction?
- [ ] Are dropdowns strictly limited to sub-hubs (no duplicate parent URLs, no cherry-picked articles)?
- [ ] Does the active route and active parent section visually highlight (`aria-current="page"` / `data-nav-active`)?
- [ ] Are semantic `<nav>`, `<ul>`, `<li>`, `aria-label`, and `rel="noopener noreferrer"` preserved?
- [ ] Does the header fit cleanly without wrapping on desktop and remain compact on mobile?
