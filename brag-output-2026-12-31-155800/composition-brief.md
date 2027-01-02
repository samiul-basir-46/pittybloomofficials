# Hyperframes Composition Brief: PittyBloom (Full Website Overview)

## Objective
Create a 24.5s vertical (1080×1920 @ 30fps) full-website overview video for **PittyBloom** (`pittybloomofficials.web.app`) that matches the real live website design pixel-for-pixel using captured 3× Retina mobile screens, real site fonts, and real brand tokens.

## Output
- Composition directory: `d:\Shohag\pittybloomofficials\brag-output-2026-12-31-155800\composition\`
- Rendered video: `d:\Shohag\pittybloomofficials\brag-output-2026-12-31-155800\brag.mp4`
- Format: `vertical` — `1080x1920` (30fps)
- Duration: `24.5s` (735 frames)

## Source Material
- Project root: `d:\Shohag\pittybloomofficials`
- Live URL captured: `https://pittybloomofficials.web.app` (via `hyperframes capture` + 3× Retina mobile Puppeteer captures)
- Primary files read: `src/index.css`, `src/shared/config/site.js`, `src/shared/layout/Header.jsx`, `OpeningAnimation.jsx`, `Footer.jsx`, `src/pages/home/HomePage.jsx`, `Hero.jsx`, `BestSelling.jsx`, `MoreProducts.jsx`, `AboutUs.jsx`, `src/pages/magazines/MagazinesPage.jsx`, `src/pages/magazine-detail/MagazineDetailPage.jsx`, `BookViewer.jsx`, `CoverViewer.jsx`
- Product name: `PittyBloom`
- Tagline / strongest claim: `make every memory bloom into a keepsake`
- Key UI & visual moments (using REAL 3× captured screens, never off-brand drawings):
  1. Exact real `OpeningAnimation` lifting straight into the real live mobile Homepage (`home-hero-slide2.png`)
  2. Smooth scroll down the full real mobile Homepage (`home-mobile-full.png`: Hero → Best Selling → More Products → About Us & giant `PITTY BLOOM`)
  3. Real `Magazines` (`magazines-mobile-top.png`) and `Frames` (`frame-mobile.png`) collection pages
  4. Real `4 Page Birthday Magazine` detail page (`magazine-detail-cover.png` → simulated tap on Next → real open 2-page flipbook spread `magazine-detail-spread.png`)
  5. Real 3-step customer flow screens: `Order Form` (`order-form-mobile.png`) → `Submit Payment Proof` (`advance-payment-mobile.png`) → `Track your order` (`track-order-mobile.png`)
  6. Authentic `#512e30` Brand Finale with real pink heart crest (`pittybloom.jpg`) and real product photography cards
- Copy that must appear verbatim:
  - `PittyBloom`
  - `GIFTS THAT HOLD YOUR FAVOURITE MOMENTS`
  - `make every memory bloom into a keepsake`
  - `pittybloomofficials.web.app`
  - `@pitty_bloom`
  - `Delivery across Bangladesh`
  - `Wrapped with care`

## Creative Direction
- Tone preset: `polished`
- Creative direction: Authentic boutique storefront overview — 100% faithful to the real PittyBloom mobile site design, smooth hardware-clean phone showcase, tactile scroll & flipbook page-turn moments.
- Interpretation: Real website screenshots stay huge (`724px` screen width inside sleek `748px` bezel on `1080px` canvas = crystal-clear legibility), top chapter titles land fast and hold dead still with WCAG-compliant contrast, zero generic SaaS copy, zero unrelated visual redesign.
- Avoid:
  - Rebuilding existing real UI from scratch where exact captures exist
  - Generic SaaS claims or ungrounded numbers
  - Any real customer order IDs or private customer data
  - Cluttered overlays covering the real website screens

## Visual Identity (exact live tokens & fonts)
- Brand Maroon: `#512e30` (`--color-brand`)
- Brand Dark: `#3a2022` (`--color-brand-dark`)
- Cream Ground: `#fbf6f7` (`--color-cream`)
- Sand Border: `#f0e4e7` (`--color-sand`)
- Lilac Accent: `#d3a6ea` (`--color-accent`)
- Blossom Pink: `#e16191`
- Text Ink: `#2a1a1c` (`--color-ink`), Warm: `#6b3f45` (`--color-warm`), White `#ffffff` on maroon
- Real Extracted Fonts (`assets/fonts/*.woff2` + `assets/fonts.css`):
  - `Crimson Text` (400, 600, 700)
  - `Great Vibes` (400)
  - `Lora` (400 italic)
  - `Inter` (400–800)

## Storyboard Contract
1. `scene-1-intro` (`0.00s–4.39s`, `4.39s`) — Real `#512e30` Opening Animation → lifts cleanly into real mobile Homepage Hero inside sleek phone frame (`Welcome to PittyBloom`, `pittybloomofficials.web.app`, tap pulse on `Explore Products →`).
2. `scene-2-home-scroll` (`4.39s–8.74s`, `4.35s`) — Smooth real scroll down `home-mobile-full.png` (`Best Selling` → `More Products` → `About Us` + `PITTY BLOOM`) with live section pill indicator.
3. `scene-3-collections` (`8.74s–13.11s`, `4.37s`) — Real `/magazines` catalog (`All · Couple · Birthday · Personal`) swiping smoothly on beat `10.93s` to real `/frame` catalog (`৳180–৳450`).
4. `scene-4-flipbook` (`13.11s–17.47s`, `4.36s`) — Real `/magazines/4-page-birthday-magazine` detail page: cover (`Cover · 4`) → tap pulse on `>` Next button (`14.73s`) → 3D page-turn reveal to open real 2-page spread (`Pages 2–3 · 4`) + `A4 / A5` size picker.
5. `scene-5-workflow` (`17.47s–21.30s`, `3.83s`) — Real 3-page customer workflow swipe: `/order-form` → `/advance-payment` → `/track-order` with matching step pills & URL bar.
6. `scene-6-outro` (`21.30s–24.50s`, `3.20s`) — Signature `#512e30` Brand Finale with real `pittybloom.jpg` crest, real product collage accents, `PittyBloom`, verbatim quote, `pittybloomofficials.web.app`, `@pitty_bloom · Delivery across Bangladesh · Wrapped with care`.

## Audio
- Audio role: Warm editorial groove with restrained interaction SFX
- Music: `assets/music/happy-beats-business-moves-vol-12-by-ende-dot-app.mp3` (`data-volume="0.30"`, `data-fade-in="0.35"`, `data-fade-out="1.4"`)
- Music cue guidance: Precomputed `vol-12` preset (`109.96 BPM`). Strong cue locks at `4.39s`, `8.74s`, `13.11s`, `17.47s`, `22.37s`. Beat-grid snaps at `3.82s`, `6.00s`, `10.93s`, `14.73s`, `18.85s`, `20.05s`.
- Audio-reactive treatment: subtle — pre-extracted per-frame RMS energy (`assets/audio-energy.js`) gently modulates ambient background glow opacity and subtle phone showcase aura.
- SFX (all local under `assets/sfx/`, durations matched strictly to real `.ogg` clip lengths):
  - `1.82s`: `impact/impactSoft_medium_001.ogg` (`0.18s`, vol `0.42`) — opening veil lift
  - `3.82s`: `ui/click2.ogg` (`0.06s`, vol `0.45`) — `Explore Products` tap
  - `6.00s`: `casino/card-place-1.ogg` (`0.14s`, vol `0.38`) — `More Products` settle
  - `10.93s`: `casino/card-slide-1.ogg` (`0.40s`, vol `0.44`) — `Magazines → Frames` swipe
  - `14.73s`: `ui/click2.ogg` (`0.06s`, vol `0.48`) — flipbook Next button tap
  - `14.90s`: `casino/card-slide-1.ogg` (`0.40s`, vol `0.44`) — 3D page turn open
  - `18.85s`: `casino/card-slide-1.ogg` (`0.40s`, vol `0.40`) — `Order Form → Payment Proof` swipe
  - `20.05s`: `casino/card-slide-1.ogg` (`0.40s`, vol `0.40`) — `Payment Proof → Track Order` swipe
  - `22.37s`: `impact/impactBell_heavy_000.ogg` (`1.20s`, vol `0.46`) — brand finale payoff
