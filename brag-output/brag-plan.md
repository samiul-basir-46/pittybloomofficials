# Brag Plan: PittyBloom

## What is this app?
PittyBloom is a Bangladeshi personalised gift studio web app where customers turn their own photos and stories into custom printed A4/A5 magazines, frames, polaroids, song books, and photo strips—ordered directly online with live delivery tracking.

## The angle
Your camera roll holds thousands of favourite moments that never leave a phone screen. PittyBloom turns them into a real printed magazine you can hold—pick your size and pages, choose front and back covers right on your photos, place an order without even needing an account, and track it all the way to your door across Bangladesh.

## Hook (first 2-3 seconds)
On PittyBloom's signature deep wine-plum canvas (`#512e30`), the 4-petal rose flower emblem blooms open as an editorial serif headline lands: **"A magazine made from your own story."** Below it, a tactile A4 magazine cover preview rises smoothly into view.

## Key moments (the middle)
- **Pick your keepsake (real `/order-form` UI):** The featured **Magazine** hero card (`From ৳200 · A4 & A5`) leads the screen while 4 companion keepsake cards (`Frames`, `Polaroids`, `Song Book`, `Photo Strip`) slide in on the beat grid before a simulated tap triggers **Order Magazine →**.
- **Customise & pick covers (real Step 1 UI):** Selecting `A4 · 8 pages · ৳549` (`Most Popular`), setting occasion `Anniversary` for fictional stand-ins `Asha & Rafi`, and tapping `Front` and `Back` cover tags directly under uploaded photo tiles.
- **Confirmed & tracked to your door (real Success + Tracking UI):** Order `#PB-261231-G01` confirms immediately, lighting up the real tracking timeline (`Order Confirmed → Processing → Dispatched → Delivered`), with `30% advance or full payment`, `Invoice ready`, and `Your photos stay private.`

## Outro / punchline
A warm dissolve back to deep plum (`#512e30`): the blooming flower and **PittyBloom** serif wordmark lock onto the final strong beat, paired with the studio's verbatim quote *"make every memory bloom into a keepsake"* and `pittybloomofficials.web.app · Delivery across Bangladesh`.

## User flow worth showing
**Entry → Key action → Result** (using clearly fictional placeholder records `Asha & Rafi` and `#PB-261231-G01`; zero real customer data):
1. **Entry:** Customer opens PittyBloom's Order Form, sees the featured **Magazine** card and other personalised gifts, and taps **Order Magazine →**.
2. **Key action:** Selects **A4 · 8 pages (৳549)**, enters **Anniversary** personalization (`Asha & Rafi`), and tags **Front** & **Back** cover photos directly in the gallery.
3. **Result:** Order **#PB-261231-G01** confirms immediately with a live delivery timeline (`Order Confirmed → Processing → Dispatched → Delivered`) and instant invoice/payment choice.

## Tone
- Preset: `polished`
- Creative direction: warm editorial boutique launch film
- Interpretation: Confident, tactile, and unhurried—clean card motion, crisp editorial serif typography, generous holds so every line is effortless to read on a phone screen, and restrained warm audio accents.

## Format: vertical — 1080x1920
## Duration: 20.5s (615 frames at 30fps)

## Visual identity (from the project)
- Background (dark hero/outro): `#512e30` (`--color-brand`), deep accent `#3a2022` (`--color-brand-dark`)
- Background (light studio UI): `#fbf6f7` (`--color-cream`), borders `#f0e4e7` (`--color-sand`), muted `#d9cdd3` (`--color-mist`)
- Accent: `#e16191` (bloom petal rose), `#e9b5c6` (soft blush tint), `#d3a6ea` (`--color-accent` lavender badge), `#6b3f45` (`--color-warm`)
- Text: `#2a1a1c` (`--color-ink`) on light surfaces, `#ffffff` and `#fbf6f7` on `#512e30`
- Display font: `Crimson Text` (editorial serif) + `Lora` (italic quote)
- Body font: `Inter`
- Strongest visual element: The 4-petal blooming flower emblem (`OpeningAnimation.jsx`), the tactile A4 cover card (`MagazineSizePreview` / `.size-preview-sheet`), and the burgundy-and-cream Order Form + Tracking UI (`ManualOrderPage.jsx`, `OrderTrackingView.jsx`).
- Vertical safe-zone framing: Keep all readable headlines, UI cards, and buttons inside `y: 250–1536` and clear of the lower-right `140px` edge so Reels, TikTok, and Shorts overlays never cover copy.

## Share copy (draft)
Turn your photos and stories into a real printed magazine—custom A4 or A5 layouts, frames, polaroids, and live delivery tracking across Bangladesh. Made to order at PittyBloom.

## Audio direction
- Role: warm bed with sparse, tactile boutique accents
- Music: `happy-beats-business-moves-vol-12-by-ende-dot-app.mp3` (steady, clean, warm — ideal for `polished`)
- Music treatment: start at `0.0s`, gentle 0.6s fade-in, steady warm volume `0.32`, smooth fade-out from `19.2s` to `20.5s` under the final logo hold.
- Music cue guidance: Bundled preset `.agents/skills/brag/assets/music/cues/happy-beats-business-moves-vol-12-by-ende-dot-app.music-cues.json` read (tempo `109.96 BPM`).
  - Major strongCue locks (3 locks): `8.74s` (0.99, Scene 2 → Scene 3 reveal), `13.11s` (0.98, Scene 3 → Scene 4 confirmation reveal), `17.47s` (0.99, Scene 4 → Scene 5 brand outro payoff).
  - Beat-grid windows for sequential elements: Scene 2 gift cards (`5.34s`, `6.00s`, `6.56s`, `7.09s`), Scene 3 cover tags (`10.93s`, `11.46s`), Scene 4 tracking stages (`13.64s`, `14.20s`, `14.73s`, `15.29s`).
- Audio-reactive treatment: subtle; modulate the soft radial rose halo behind the opening flower, hero card glow, and closing wordmark using smooth musical energy—never waveforms, equalizers, or strobing.
- SFX posture: sparse and warm (low/medium HF risk only from `sfx-analysis.md`); motion-matched for tactile clicks, soft card glides, and a gentle final bell resonance.
- Audio-coupled moments: blooming flower reveal, 4 companion product cards gliding in, simulated button taps (`Order Magazine`, `A4 · 8 pages`, `Front` / `Back` cover tags), tracking confirmation arrival, and final brand payoff.
- Restraint rule: Never stack loud/harsh clicks or rapid ticks; keep SFX warm (`0.42–0.65` volume) so the boutique craft feel stays calm and premium.

## Storyboard

### Scene 1 — Editorial Hook & Keepsake Reveal — 4.40s (0.00s – 4.40s)
Deep plum `#512e30` canvas with a soft breathing rose radial glow (`#e16191`). At `0.15s`, the 4-petal PittyBloom flower blooms cleanly at top-center of the safe zone. Eyebrow `★ GIFTS THAT HOLD YOUR FAVOURITE MOMENTS ★` fades in, followed at `0.56s` by the editorial serif headline: **"A magazine made from your own story."** (holds fully settled for 3.2s+). At `1.64s`, a floating tactile A4 magazine cover preview (`PITTYBLOOM` · rose arch artwork · *"make every memory bloom"*) glides up beneath the headline with subtle depth shadow.
Sequential/interaction: yes — 4 petals unfold sequentially, then headline, then tactile magazine preview rises.
Audio intent: warm, inviting opening that establishes editorial craft.
Audio-coupled idea: soft low-risk reveal thud on the headline/card entrance; subtle audio-reactive bloom glow.
Music: `happy-beats-business-moves-vol-12-by-ende-dot-app.mp3` (steady, clean, warm; fade-in 0.6s).
Transition mood: soft crossfade/slide (4.20s–4.40s, aligned near 4.39s beat) → Scene 2.

### Scene 2 — Pick Your Keepsake (Real Order Form UI) — 4.35s (4.40s – 8.75s)
Warm cream `#fbf6f7` canvas showing PittyBloom's actual Order Form header (`Order Form` + 5-step pill bar with `1 Products` active). The featured **Magazine** hero card (`MAIN PRODUCT` · `Magazine` · `From ৳200 · A4 & A5` · `Order Magazine →`) lands cleanly at `4.65s`. Beneath it, a 2×2 grid of companion gift cards (`Frames · From ৳250`, `Polaroids · From ৳72`, `Song Book · From ৳849`, `Photo Strip · From ৳40`) glides in one by one on the beat grid (`5.34s`, `6.00s`, `6.56s`, `7.09s`) and holds together for full readability. At `7.64s`, a simulated touch ring taps **`Order Magazine →`**, depressing the button with a crisp tactile click.
Sequential/interaction: yes — 4 companion gift cards arrive sequentially, followed by a simulated tap on `Order Magazine →`.
Audio intent: tactile, responsive app demonstration.
Audio-coupled idea: soft card slide accent on the first card arrival (`5.34s`) and clean UI click on the `Order Magazine →` tap (`7.64s`).
Music: steady warm bed continues.
Transition mood: clean upward slide/crossfade (**beat-locked: `8.74s`** strong cue) → Scene 3.

### Scene 3 — Customise Magazine & Pick Covers (Real Step 1 UI) — 4.40s (8.75s – 13.15s)
Order Form advances to Step 2 (`1 ✓` → `2 Details` active). The `Magazine #1` configuration card opens cleanly:
- Size selector highlights **`A4 · 8 pages · ৳549`** with the lavender `Most Popular` badge (`9.29s`).
- Personalization row displays `Occasion: Anniversary` · `Names: Asha & Rafi` (fictional stand-in, `9.83s`).
- Photo upload strip displays 3 stylized warm keepsake photo tiles; simulated taps highlight **`Front`** cover (`10.93s`) on tile 1 and **`Back`** cover (`11.46s`) on tile 2 in `#512e30` brand pills.
- Burgundy bottom bar displays `Current product subtotal · ৳549` and holds completely settled for 1.5s+ so every detail reads effortlessly.
Sequential/interaction: yes — size pick, personalization card, then simulated taps selecting `Front` and `Back` cover badges.
Audio intent: crisp, tactile customization feedback.
Audio-coupled idea: soft selection click on size choice (`9.29s`) and cover-badge taps (`10.93s`, `11.46s`).
Music: steady warm bed continues with gentle presence on the card.
Transition mood: smooth slide/dissolve (**beat-locked: `13.11s`** strong cue) → Scene 4.

### Scene 4 — Confirmed & Tracked Across Bangladesh (Real Tracking UI) — 4.35s (13.15s – 17.50s)
Success & live Order Tracking card (`OrderTrackingView.jsx`) enters cleanly on `#fbf6f7`:
- Green checkmark badge + **`Order confirmed`** pill + **`Order #PB-261231-G01`** (fictional stand-in).
- Vertical progress timeline lights up sequentially across 4 grounded stages (`13.64s`, `14.20s`, `14.73s`, `15.29s`), then holds fully settled for ~2.0s:
  1. **Order Confirmed** — Placed instantly, no account needed
  2. **Processing** — Draft preview before printing
  3. **Dispatched** — Steadfast Courier tracking
  4. **Delivered** — Across Bangladesh
- Clean footer pills: `30% Advance or Full Payment` · `Invoice ready` · `Your photos stay private.`
Sequential/interaction: yes — 4 tracking stages illuminate down the timeline line one by one, then hold together.
Audio intent: reassuring completion and trust.
Audio-coupled idea: warm soft confirmation accent at `13.15s` and gentle completion chime as the timeline settles at `15.29s`.
Music: warm bed builds gently toward final brand payoff.
Transition mood: soft editorial dissolve (**beat-locked: `17.47s`** strong cue) → Scene 5.

### Scene 5 — Brand Payoff / Outro — 3.00s (17.50s – 20.50s)
Returns to the signature deep plum `#512e30` canvas with a gentle audio-reactive rose halo. At `17.47s`–`17.55s` (**beat-locked: `17.47s`**), the 4-petal flower and **`PittyBloom`** serif wordmark (`Bloom` tinted `#e9b5c6`) land center-stage. At `18.02s`, the verbatim italic quote *“make every memory bloom into a keepsake”* fades in beneath it. At `18.56s` (strong cue `0.99`), the clean light pill **`pittybloomofficials.web.app`** with `Delivery across Bangladesh · Wrapped with care` appears and holds fully settled through `20.50s`.
Sequential/interaction: yes — flower + wordmark → quote → URL CTA pill.
Audio intent: warm, confident, lingering boutique finish.
Audio-coupled idea: soft resonant bell accent (`impactBell_heavy_000.ogg` at low volume `0.42`) on the brand reveal at `17.47s`; music fades smoothly to silence over the final 1.2s.
Music: gentle fade-out (`19.2s–20.5s`).
Transition mood: hold on clean settled end frame.

**Music mood for this video:** polished / warm editorial
**Audio summary:** A steady, warm boutique music bed carries the 20.5s vertical film from the blooming flower hook through tactile UI taps and card glides, resolving in a gentle resonant bell and smooth fade-out on the PittyBloom wordmark.
