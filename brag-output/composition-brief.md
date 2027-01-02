# Hyperframes Composition Brief: PittyBloom

## Objective
Create a short, vertical (9:16) editorial launch-style brag video for **PittyBloom**, a Bangladeshi personalised keepsake gift studio web app.

## Output
- Composition directory: `brag-output/composition/`
- Rendered video: `brag-output/brag.mp4`
- Poster image: `brag-output/brag.jpg` (baked as frame 0 of `brag.mp4`)
- Format: `vertical` — `1080×1920` at `30fps`
- Duration: `20.5s` (`615` frames)

## Source Material
- Project root: `d:\Shohag\pittybloomofficials`
- Primary files read: `index.html`, `src/index.css`, `src/shared/config/site.js`, `src/shared/layout/OpeningAnimation.jsx`, `src/pages/home/components/Hero.jsx`, `src/pages/magazine-detail/data.js`, `src/pages/manual-order/catalog.js`, `src/pages/manual-order/ManualOrderPage.jsx`, `src/shared/ui/OrderTrackingView.jsx`
- Product name: **PittyBloom**
- Tagline / strongest claim: *"A magazine made from your own story."* / *"make every memory bloom into a keepsake"*
- Key UI / visual moments to recreate:
  1. Opening 4-petal blooming flower emblem + tactile A4 cover preview (`OpeningAnimation.jsx` + `.size-preview-sheet` in `src/index.css`)
  2. Real `/order-form` Step 0 (`Order Form` · 5-step bar · Featured `Magazine` hero card `From ৳200 · A4 & A5` · 4 companion gift cards: `Frames`, `Polaroids`, `Song Book`, `Photo Strip`) with simulated tap on `Order Magazine →`
  3. Real Step 1 Magazine customizer (`A4 · 8 pages · ৳549` + `Most Popular` lavender badge, `Anniversary` personalization with fictional stand-ins `Asha & Rafi`, and photo upload tiles with simulated `Front` and `Back` cover selection)
  4. Real Order Confirmed + Live Tracking timeline (`Order #PB-261231-G01` fictional stand-in · `Order Confirmed → Processing → Dispatched → Delivered` · `30% Advance or Full Payment` · `Invoice ready` · `Your photos stay private.`)
- Copy that must appear verbatim:
  - `A magazine made from your own story.`
  - `★ GIFTS THAT HOLD YOUR FAVOURITE MOMENTS ★`
  - `make every memory bloom into a keepsake`
  - `Delivery across Bangladesh`
  - `Your photos stay private.`
  - `Wrapped with care`
- Privacy note: Zero real customer names, phone numbers, emails, or database records. Fictional placeholder stand-ins (`Asha & Rafi`, `#PB-261231-G01`) only.

## Creative Direction
- Tone preset: `polished`
- Creative direction: `warm editorial boutique launch film`
- Interpretation: Confident, tactile, unhurried boutique craft—clean vertical layout within Reels/TikTok/Shorts safe zones (`y: 250–1520`, clear of lower-right `140px`), generous reading holds (`>= 1.5s`), crisp WCAG AA contrast (`>= 4.5:1`), all text `>= 30px`, and warm restrained audio accents.
- LOOK line: Editorial keepsake studio on `#512e30` deep plum and `#fbf6f7` warm paper cream with `#f0e4e7` blush sand borders, `#e16191` petal rose, `#e9b5c6` soft blush, `#d3a6ea` lavender tags, `#2a1a1c` deep ink, `EB Garamond` display/italic serif (closest bundled editorial match to `Crimson Text` & `Lora`), and `Inter` UI sans; banned: generic cyan/neon SaaS glows, equalizer bars, bounce on UI, sub-30px text, or muddy crossfades.
- Angle: Turn camera-roll memories into a real printed magazine you can hold—configured online in minutes without an account and tracked to your door across Bangladesh.
- Hook: Blooming 4-petal flower + *"A magazine made from your own story."* + floating tactile A4 cover preview on `#512e30`.
- Outro / punchline: Blooming flower + **PittyBloom** wordmark + *"make every memory bloom into a keepsake"* + `pittybloomofficials.web.app`.
- Avoid:
  - Generic SaaS language
  - Abstract filler visuals or audio visualizers
  - Unrelated visual redesign or real customer PII

## Visual Identity
- Dark canvas (Hook & Outro): `#512e30` (`--color-brand`) with soft `#e16191` radial bloom glow
- Light UI canvas (Scenes 2–4): `#fbf6f7` (`--color-cream`), cards `#ffffff`, borders `#f0e4e7` (`--color-sand`)
- Text on dark: `#ffffff` and `#f7d4df`
- Text on light: `#2a1a1c` (`--color-ink`), `#512e30` (`--color-brand`), `#5a393d` (accessible muted plum, >= 7:1 contrast)
- Accent: `#e16191` (petal rose), `#d3a6ea` (`--color-accent` lavender pill with `#2a1a1c` text), `#14532d` on `#dcfce7` (confirmed badge)
- Display font: `EB Garamond` (bundled in HyperFrames; editorial serif + italic match to `Crimson Text` & `Lora`)
- Body font: `Inter` (bundled in HyperFrames; exact project UI font)
- Visual references from project: 4-petal `.opening-flower`, `.size-preview-sheet` A4 arch cover art, `ManualOrderPage.jsx` cards, `OrderTrackingView.jsx` vertical timeline.

## Storyboard
Use `brag-output/brag-plan.md` as the creative contract:
1. `scene-1-hook` — `0.00s–4.40s` (`4.40s`) — Deep plum `#512e30`, blooming flower, `"A magazine made from your own story."`, floating A4 cover preview (`PITTYBLOOM`).
2. `scene-2-pick` — `4.40s–8.75s` (`4.35s`) — Real `Order Form` Step 0: featured `Magazine` hero card + 4 companion gift cards (`Frames`, `Polaroids`, `Song Book`, `Photo Strip`) on beat-grid + simulated tap on `Order Magazine →`.
3. `scene-3-custom` — `8.75s–13.15s` (`4.40s`) — Real Step 1 `Magazine #1`: `A4 · 8 pages · ৳549` (`Most Popular`), `Anniversary` (`Asha & Rafi`), 3 photo tiles with simulated `Front` & `Back` cover taps, subtotal bar `৳549`.
4. `scene-4-track` — `13.15s–17.50s` (`4.35s`) — Real Success & Live Tracking (`#PB-261231-G01`): 4 illuminated stages (`Order Confirmed → Processing → Dispatched → Delivered`), `30% Advance or Full Payment`, `Invoice ready`, `Your photos stay private.`
5. `scene-5-outro` — `17.50s–20.50s` (`3.00s`) — Deep plum `#512e30`, blooming flower + `PittyBloom` wordmark, *"make every memory bloom into a keepsake"*, `pittybloomofficials.web.app · Delivery across Bangladesh · Wrapped with care`.

## Audio
- Audio role: warm bed with sparse, low-HF-risk tactile accents
- Audio arc: gentle fade-in on deep plum hook → subtle tactile taps & card slide through the live order workflow → warm confirmation hit → soft resonant bell on final PittyBloom brand lockup → gentle fade-out.
- Music: `happy-beats-business-moves-vol-12-by-ende-dot-app.mp3` (copied to `brag-output/composition/assets/music/`)
- Music treatment: `data-start="0"`, `data-duration="20.5"`, `data-track-index="10"`, `data-volume="0.32"`, `data-fade-in="0.6"`, `data-fade-out="1.2"`.
- Music cue guidance: Bundled preset `.agents/skills/brag/assets/music/cues/happy-beats-business-moves-vol-12-by-ende-dot-app.music-cues.json` (`109.96 BPM`).
  - Strong-cue locks: `8.74s` (Scene 2 → Scene 3), `13.11s` (Scene 3 → Scene 4), `17.47s` (Scene 4 → Scene 5 brand payoff).
  - Beat-grid windows: Scene 2 gift cards (`5.34s`, `6.00s`, `6.56s`, `7.09s`), Scene 3 cover selections (`10.93s`, `11.46s`), Scene 4 tracking stages (`13.64s`, `14.20s`, `14.73s`, `15.29s`).
- Audio-reactive treatment: subtle; drive the radial rose bloom glow opacity/scale in Scenes 1 & 5 and subtle ambient glow behind active UI cards using the precomputed per-beat RMS/bass curve from `vol-12.music-cues.json` (deterministic GSAP tweens, no visualizers).
- SFX selection guidance (from `.agents/skills/brag/assets/sfx/sfx-analysis.md` — low/medium HF risk):
  - `impact/impactSoft_medium_001.ogg` (low HF risk) — Scene 1 headline/cover reveal (`0.55s`) & Scene 4 Order Confirmed reveal (`13.12s`)
  - `casino/card-slide-1.ogg` (medium HF risk) — Scene 2 companion gift card glide (`5.30s`)
  - `interface/click_003.ogg` (low HF risk) — simulated tap on `Order Magazine →` (`7.62s`)
  - `ui/click2.ogg` (low HF risk) — selecting `A4 · 8 pages` (`9.27s`)
  - `interface/click_002.ogg` (low HF risk) — selecting `Front` (`10.91s`) and `Back` (`11.44s`) cover tags
  - `impact/impactBell_heavy_000.ogg` (medium HF risk, low volume `0.42`) — Scene 5 final `PittyBloom` brand payoff (`17.47s`)
- Audio files copied locally under `brag-output/composition/assets/`.

## Hyperframes Instructions
- Build `brag-output/composition/index.html` and 5 modular sub-compositions under `brag-output/composition/compositions/`.
- Follow HyperFrames 0.10.84 contract strictly: matching `data-composition-id` / host `id` / `window.__timelines[id]`, `tl.fromTo(...)` inside scenes, zero CSS `transform` conflicts on GSAP targets, zero `.clip` visibility/display tweens, zero sub-30px text, WCAG AA contrast on every visible text element, and clean `npx hyperframes check` pass before render.
- Keep creation and rendering local.
