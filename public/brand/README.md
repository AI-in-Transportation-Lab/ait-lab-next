# AIT Lab brand assets

The mark is the letter A drawn as a road in perspective: two edges meet at the apex, and the centerline dashes shrink as they recede, with the widest dash as the crossbar. It is one solid color. Use `logo-mark.svg` and `logo-full.svg` (ink, #15171A) on light backgrounds, and the `-white` files on dark ones or on photos. On the site, the React `Logo` component uses `currentColor`, so it follows the text color in both themes. The yellow tile (#F5C400 with the mark in #15171A) is used for the favicon, app icon and `logo-mark-512.png`; `logo-full-1200.png` is ink on #F4F5F3. Keep clear space around the logo equal to the width of one road leg of the mark (about a quarter of the mark's width). Do not use the mark below 16px, and do not recolor it, add gradients, shadows or outlines, or stretch it. The wordmark is Overpass Bold, converted to outlines in the SVG files so they render without the font.

## Files

| File | Use |
|---|---|
| `logo-full.svg`, `logo-full.png` (2400 px) | Logo for light backgrounds |
| `logo-full-white.svg`, `logo-full-white.png` (2400 px) | Logo for dark backgrounds and photos |
| `logo-mark.svg`, `logo-mark.png` (1024 px) | Mark alone, for light backgrounds |
| `logo-mark-white.svg`, `logo-mark-white.png` (1024 px) | Mark alone, for dark backgrounds |
| `logo-tile.svg`, `logo-tile.png` (1024 px) | Yellow app icon, for profile pictures |

All of these are on https://www.ait-lab.org/brand and in `ait-lab-logos.zip`. The PNGs and the ZIP are generated from the SVGs by `node scripts/brand-assets.mjs`.

