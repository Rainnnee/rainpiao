# Version B: "night drawings"

A style exploration on branch `feat/new-design-b`. It keeps the palette and the content, and rebuilds the presentation around the illustration language of the NSDC and CS2 artwork.

## The ideas, each easy to borrow on its own

1. **One illustration language everywhere.** Every project and hobby has a drawing in `assets/images/scenes/` with the same vocabulary as `sleep.svg` and `cs2.svg`: navy night or dusk sky (or a pale day sky for variety), paper cards with soft drop shadows, pink and signal-blue accents, dotted pink paths. The eight older concept drawings were redrawn to match; the originals stay untouched in `concepts/`.
2. **The hero is a drawing, not a photo backdrop.** A night-to-dusk sky with stars and a moon. The pier photo and a "Highlights so far" diary card sit on it as paper objects, the way the diary page sits in the NSDC drawing. This is the page's one entrance animation (the two cards settle once).
3. **Probes: a paper control laid on the drawing.** Four projects let visitors try the result with real reported numbers:
   - NSDC: a slider pushes an example bedtime later and shows how much waking shifts (0.346 h per hour, 95% CI 0.228–0.465).
   - CS2: coin flip, team form and Ridge on one log-loss scale (0.6931, 0.6691, 0.6641).
   - CLIP: plain vs clipped scan detection power (19.9% vs 97.7%, one simulated setting).
   - 字生: the live demo replaces its drawing in place, on request.
4. **Explore and Reading from one document.** `.x` elements are Explore-only and `.r` elements Reading-only. Reading is a single serif column: honors, projects with professional titles and CV bullets, education, skills, a one-line "Outside class". It hides drawings, probes, music and hobby tiles. The switch is a two-button segmented control and shares the `rainpiao-mode` storage key with the project pages.
5. **Color keys for categories.** Data science pink, ML blue, research sky, software navy, competitions a ring. The same key colors the group rule and status dot.
6. **Bookends.** Night sky at the top, a dawn sky at the bottom ("See you around").

## Type

Newsreader (display and Reading body) and Hanken Grotesk (Explore body and UI). No all-caps labels or monospace data labels.

## Factual boundaries

Probe numbers are the published team estimates already on the project pages. The NSDC example night (23:00 to 07:00) is illustrative and labelled "planned". Drawings are decorative and say so in the footer.

## Day and night

The page follows the visitor's local clock: 06:00–17:59 is day, otherwise night. Add `?sky=day` or `?sky=night` to any page to preview either one.

- The opening section uses the original skyline (`assets/images/sky-preview.jpg`, then `sky-full.png` on wide screens). By day it shows as it is, with a light wash behind the text. At night the same image is darkened, so the blue deepens and the pink clouds stay, with stars on top.
- **To replace the skyline later,** change the two paths on the `.hero__photo` image in `index.html` (`src` for the preview, `data-full` for the large file) and the matching preload link. Nothing else refers to it.
- Every drawing has a day twin in `assets/images/scenes/day/` with the same name. A small script in each page's head swaps `scenes/name.svg` for `scenes/day/name.svg` by day. Without JavaScript the night set shows.

## Animated scenes (from Version C)

Ten of the eleven project drawings are Version C's animated scenes (`scripts/draw-vignettes.py` on `feat/island-world-c`): the bedtime hand slips, points gather into 永, cards are dealt, a scan window finds a patch, rollouts draw, notes lift onto a piano roll, cars pass a sensor sweep, a price line draws through a quote band, a 48-hour ring fills, and a graph climbs to Gold. The animation lives inside each SVG, so the page needs no script for it.

- Night copies are C's files as drawn. Day copies in `scenes/day/` swap the sky for the day gradient, remove the stars, lift the low clouds, and darken the few light marks that sat on the sky.
- Motionless copies live in `scenes/still/` and `scenes/day/still/`. A Motion button in the navigation (saved as `rainpiao-motion`, the same key Version C uses) swaps them in. Following Rain's preference, the drawings move even when the system asks for reduced motion; the button is the way to stop them.
- CS2 keeps B's own tactical-map drawing, animated with SMIL: players move along the dotted rotation routes, the sites pulse when they arrive, the crosshair turns, and the forecast card's win bar shifts, the round tally fills, and the curve draws.
- The five hobby drawings stay B's own, still in both looks.

## Live demos

字生 and PocketSolver both open in place of their drawing on request. PocketSolver is the team's Streamlit app (the same embed the team writeup at nmokey.com uses), with an "Open in a new tab" fallback. Streamlit puts idle apps to sleep, so the first visitor may see its wake-up screen.

## Brand banners and the keyboard (December 6, later)

- LiDAR (Seyond), USACO, IMC Prosperity 4 and DataFest use brand banners instead of drawings, at Rain's request. Each keeps the organisation's own artwork and look (Seyond's mint striped mark on dark, USACO's wordmark and tree on white, Prosperity's event art, DataFest's dot-matrix logo) and adds the site palette: navy fields, a pink stripe or tint, a sky-to-pink band, and pink accents in the dot pattern. They are HTML and CSS around the existing logo files, shared by the homepage and the four project pages, and look the same by day and night.
- The 谱生 piano roll now has a real keyboard: one white strip per octave with black keys in groups of three and two, sitting between the white keys.

## Scenes (December 6, evening): reverted, then small edits

Rain preferred the earlier scenes to a text-heavy rework, so the scenes are back to Version C's animated drawings (with the day and still copies) and B's own animated CS2 map, with the real piano keyboard. Words inside drawings stay minimal; motion carries the mechanism. Two small edits:

- **字生:** the same diffusion animation, but 永 now resolves clearly when the points gather (opacity .85 instead of .22), and by day it is navy instead of white.
- **CS2:** wordless prediction: the win bar settles toward the pink team before the rounds, a small marker shows the pick, pink rounds then fill faster than blue, and the bar pulses when the result matches.

The LiDAR project uses a canvas scene (`assets/scripts/lidar-car.js`) in the same sky and palette as the others: one car drives down a street past a roadside sensor, rendered as a point cloud (only surfaces facing the sensor return, resampled every sweep, coloured by height), inside a 3D tracking cuboid with a heading arrow and a dotted track. A small Seyond mark sits in the corner. Valorant now shows Diamond 2 as the current rank (updated December 2026).

## Navigation switches and the top note

- A Day/Night button sits beside Motion and Explore/Reading. It overrides the clock and is remembered (`rainpiao-sky`); the hero crossfades between the two skies.
- The hero note is now “Right now, I’m…” with three tabs: building (a tiny 永 resolving, and a button that opens the 字生 demo), researching (the BruinML question), and making music (plays Breath Away through the page's own player). Achievements stay in the work section and in Reading mode.

## Fewer words (December 13)

- The homepage shows a drawing or demo, a title, one line, and links. Longer copy lives on the project pages and in Reading mode.
- Each project has a link row: Details, plus Code (GitHub) and Writeup where the work is public. Code links show in Reading mode too.
- Probe readouts are short numbers, with one-line caveats kept where they limit the claim.
- The NSDC slider glides from 0 to 1 h once on first view to show that it moves.
- Fix: the Seyond mark filled the whole banner when the LiDAR project opened in the reader.
- Each project carries one highlight line (pink rule, serif): the single thing to remember. Interactive controls use verb-first labels: "Slide bedtime later", "Compare forecasts", "Compare scans".

## Icon and opening (December 14)

- Favicon and touch icon: the ℝℙ monogram (FreeSerif double-struck glyphs as paths), pink ℝ and paper ℙ on navy. `assets/images/favicon.svg`, `favicon-32.png`, `apple-touch-icon.png`.
- Opening (third version): a full-screen veil in the current sky's colours (navy at night, blue to pink by day). ℝ and ℙ come into focus as the monogram, well spaced, and a dotted hairline draws beneath them. The veil then dissolves as the blurred sky sharpens, the initials glide to their places in the name, and “ain” and “iao” reveal with a soft wipe. The lead, buttons, trail and navigation follow, then the cards. About 4 s. It plays once per browser session, never on a project deep link, in Reading mode or with Motion off. Click, scroll or any key finishes it. `?intro=1` replays it.
- The hero is now a full screen tall (`100svh`), so the first view is all sky with no page background showing below it.

### Opening: the name from noise (December 14)

Of three concepts (diffusion, constellation, ink), Rain chose diffusion, but not with a bare ℝℙ mark. The opening now generates the whole name: a screen of coarse grain is denoised in 24 sampler-like steps onto "Rain Piao", in place, in the hero's own type. Grain starts cool grey and coarse and resolves to fine specks in the name's own colours (pink initials, white tails at night, ink by day); earlier steps leave a faint trail. Halfway through, the veil opens as a widening circle centred on the name, so the sky comes into focus outward from it; a band of light crosses the name as it resolves; a few hundred grains settle as twinkling stars and fade. The real title takes over at 1.7 s with nothing moving and the rest of the page is in place by about 2.2 s, so visitors are never kept waiting. It echoes 字生 (noise into a character). Code: `assets/scripts/opening.js`; the name is rendered character by character at the positions the browser chose, so the hand-over lines up. Skip with click, key or scroll; a ten-second failsafe always ends it.

When it plays: on the first visit in a tab and on a hard refresh at the top of the page. Not on a normal refresh, when coming back, or when the page was scrolled away from the top. Browsers don't report which kind of refresh happened; the script checks whether the page itself was fetched again (hard refresh) or answered from the cache (normal refresh). The scroll position is kept in sessionStorage on pagehide.
