# Avanta brand assets

The logo is drawn as vectors: a geometric A that is also a shopping cart (handle on the left, two wheels), with a leaf over its right side. The wordmark and tagline are Montserrat SemiBold and Medium, converted to outlines, so no font has to be installed to show them. Everything is generated from one geometry by `scripts/brand/gen.py`, so all versions match.

## Colours

| Token | Hex | Use |
|---|---|---|
| Forest | `#0F3D2E` | Logo background, app icon, splash |
| Leaf | `#6BAF6A` | The leaf |
| Cream | `#FAF7EE` | Logo on forest, light background |
| Gold | `#D6A035` | Thin rules beside the tagline and in the horizontal logo. Not for small text on cream |
| White | `#FFFFFF` | Monochrome white |

Also in `colors/brand-tokens.json` and `src/constants/brand.ts`.

## Logos

PNG copies, 1200 px wide, are in `png/`. Files without a background are transparent.

| File | What | Use on |
|---|---|---|
| `logo-primary.svg` | Cream symbol and wordmark on forest (the main presentation) | Anywhere, has its own background |
| `logo-primary-tagline.svg` | The same with "Spend smarter. Live better." | Anywhere |
| `logo-light.svg`, `logo-light-tagline.svg` | Forest on cream | Anywhere, has its own background |
| `logo-stacked.svg` | Symbol above AVANTA, forest | Light backgrounds |
| `logo-stacked-cream.svg` | The same in cream | Dark backgrounds |
| `logo-tagline.svg`, `logo-tagline-cream.svg` | Stacked, with tagline | Light / dark |
| `logo-horizontal.svg` | Symbol beside AVANTA, gold divider | Light backgrounds. Used in the app header |
| `logo-horizontal-cream.svg` | The same in cream | Dark backgrounds |
| `logo-symbol.svg`, `logo-symbol-cream.svg` | Symbol only | Light / dark |
| `logo-mono-white.svg`, `logo-mono-black.svg`, `logo-mono-forest.svg` | One colour, stacked | Print, embossing, single-colour use |
| `logo-symbol-mono-white.svg`, `logo-symbol-mono-black.svg` | One colour, symbol only | The same |

In one-colour versions the leaf is set apart from the A by a cut-out gap, so it still reads.

## Icons (`icons/`)

| File | Size | Use |
|---|---|---|
| `app-icon.png` | 1024, opaque | iOS and default app icon (also `assets/images/icon.png`) |
| `adaptive-icon-foreground.png` | 1024, transparent | Android adaptive foreground; the symbol stays inside the safe circle |
| `adaptive-icon-background.png` | 1024 | Android adaptive background, forest |
| `adaptive-icon-monochrome.png` | 1024 | Android 13 themed icon |
| `splash-icon.png` | 1024, transparent | Splash screen, on forest |
| `social-square.png` | 1024, opaque | Website and social profiles |
| `favicon.ico` | 16, 32, 48 | Browsers |
| `favicon-16/32/48/96.png`, `favicon.svg` | | Browsers; 16 and 32 leave out the leaf vein |
| `apple-touch-icon.png` | 180 | iOS home screen for the website |

## Rebuilding

```bash
pip install fonttools
curl -fL -o scripts/brand/fonts/Montserrat.ttf "https://raw.githubusercontent.com/google/fonts/main/ofl/montserrat/Montserrat%5Bwght%5D.ttf"
python3 scripts/brand/gen.py /tmp/brand
```

`scripts/brand/render.cjs` renders an SVG to an exact-size PNG with Playwright.
