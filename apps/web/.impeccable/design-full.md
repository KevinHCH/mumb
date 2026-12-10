---
name: Mumb
description: Private whisper dictation from your phone to your cursor.
colors:
  bg: "#fafafa"
  surface: "#f0f0f0"
  desk: "#f0f0f0"
  sheet: "#fafafa"
  text: "#1a1a1a"
  text-2: "#3d3d3d"
  muted: "#6b6b6b"
  rule: "#e0e0e0"
  rule-strong: "#858585"
  primary: "#1a1a1a"
  primary-hover: "#383838"
  on-primary: "#fafafa"
  ok: "#15803d"
  rec: "#dc2626"
  on-state: "#ffffff"
  bg-dark: "#0c0c0c"
  surface-dark: "#161616"
  desk-dark: "#0c0c0c"
  sheet-dark: "#161616"
  text-dark: "#ededed"
  text-2-dark: "#c4c4c4"
  muted-dark: "#8f8f8f"
  rule-dark: "#2c2c2c"
  rule-strong-dark: "#666666"
  primary-dark: "#ededed"
  primary-hover-dark: "#cfcfcf"
  on-primary-dark: "#0c0c0c"
  ok-dark: "#22c55e"
  rec-dark: "#ef4444"
  on-state-dark: "#0c0c0c"
typography:
  display:
    fontFamily: "OpenMono, ui-monospace, SFMono-Regular, Menlo, Consolas, Liberation Mono, monospace"
    fontSize: "clamp(2.1rem, 1rem + 3vw, 3.5rem)"
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: "-0.04em"
  headline:
    fontFamily: "OpenMono, ui-monospace, SFMono-Regular, Menlo, Consolas, Liberation Mono, monospace"
    fontSize: "clamp(1.5rem, 1.1rem + 1.3vw, 2.25rem)"
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: "-0.035em"
  price:
    fontFamily: "OpenMono, ui-monospace, SFMono-Regular, Menlo, Consolas, Liberation Mono, monospace"
    fontSize: "3rem"
    fontWeight: 400
    lineHeight: 1
    letterSpacing: "-0.03em"
  wordmark:
    fontFamily: "OpenMono, ui-monospace, SFMono-Regular, Menlo, Consolas, Liberation Mono, monospace"
    fontSize: "1.75rem"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "-0.04em"
  ptt:
    fontFamily: "OpenMono, ui-monospace, SFMono-Regular, Menlo, Consolas, Liberation Mono, monospace"
    fontSize: "1.375rem"
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: "-0.03em"
  title:
    fontFamily: "OpenMono, ui-monospace, SFMono-Regular, Menlo, Consolas, Liberation Mono, monospace"
    fontSize: "1.25rem"
    fontWeight: 700
    letterSpacing: "-0.03em"
  subtitle:
    fontFamily: "OpenMono, ui-monospace, SFMono-Regular, Menlo, Consolas, Liberation Mono, monospace"
    fontSize: "1.0625rem"
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: "-0.01em"
  command:
    fontFamily: "OpenMono, ui-monospace, SFMono-Regular, Menlo, Consolas, Liberation Mono, monospace"
    fontSize: "1.125rem"
    fontWeight: 700
  lede:
    fontFamily: "OpenMono, ui-monospace, SFMono-Regular, Menlo, Consolas, Liberation Mono, monospace"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.65
  body:
    fontFamily: "OpenMono, ui-monospace, SFMono-Regular, Menlo, Consolas, Liberation Mono, monospace"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.7
    fontFeature: "\"calt\" 0"
  small:
    fontFamily: "OpenMono, ui-monospace, SFMono-Regular, Menlo, Consolas, Liberation Mono, monospace"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.55
  meta:
    fontFamily: "OpenMono, ui-monospace, SFMono-Regular, Menlo, Consolas, Liberation Mono, monospace"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "OpenMono, ui-monospace, SFMono-Regular, Menlo, Consolas, Liberation Mono, monospace"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1
    letterSpacing: "0.06em"
rounded:
  none: "0px"
spacing:
  hairline: "1px"
  xs: "0.5rem"
  sm: "0.75rem"
  md: "1rem"
  lg: "1.5rem"
  xl: "3rem"
  scene: "6rem"
  app-section: "1.125rem"
  touch: "2.75rem"
  control: "3rem"
  wing: "17.5rem"
  cue-margin: "8rem"
  gutter: "2.75rem"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.small}"
    rounded: "{rounded.none}"
    padding: "0 1.25rem"
    height: "3rem"
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
    textColor: "{colors.on-primary}"
  button-outline:
    backgroundColor: "{colors.bg}"
    textColor: "{colors.text}"
    typography: "{typography.small}"
    rounded: "{rounded.none}"
    padding: "0 0.75rem"
    height: "3rem"
  button-outline-hover:
    backgroundColor: "{colors.text}"
    textColor: "{colors.bg}"
  button-disabled:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.muted}"
  command-bar:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.text}"
    typography: "{typography.command}"
    rounded: "{rounded.none}"
    height: "3.5rem"
  command-copy:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.small}"
    padding: "0 1.25rem"
    width: "6.5rem"
  command-copy-copied:
    backgroundColor: "{colors.bg}"
    textColor: "{colors.text}"
  cue-mark-stby:
    backgroundColor: "transparent"
    textColor: "{colors.muted}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "0 0.5em"
    height: "2em"
  cue-mark-go:
    backgroundColor: "{colors.text}"
    textColor: "{colors.bg}"
  cue-nav-current:
    backgroundColor: "{colors.text}"
    textColor: "{colors.bg}"
    typography: "{typography.label}"
    padding: "0.2rem 0.35rem"
  theme-toggle:
    backgroundColor: "transparent"
    textColor: "{colors.text}"
    rounded: "{rounded.none}"
    size: "2.75rem"
  theme-toggle-hover:
    backgroundColor: "{colors.text}"
    textColor: "{colors.bg}"
  segmented:
    backgroundColor: "{colors.bg}"
    textColor: "{colors.text}"
    typography: "{typography.meta}"
    padding: "0 0.75rem"
    height: "2.75rem"
  segmented-active:
    backgroundColor: "{colors.text}"
    textColor: "{colors.bg}"
  toggle:
    backgroundColor: "{colors.bg}"
    textColor: "{colors.text}"
    typography: "{typography.meta}"
    padding: "0 0.75rem"
    height: "3rem"
  toggle-box-active:
    backgroundColor: "{colors.text}"
    size: "0.875rem"
  input:
    backgroundColor: "{colors.bg}"
    textColor: "{colors.text}"
    typography: "{typography.body}"
    rounded: "{rounded.none}"
    padding: "0 0.875rem"
    height: "3rem"
  push-to-whisper:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.ptt}"
    rounded: "{rounded.none}"
    padding: "1.5rem"
    height: "clamp(13rem, 38dvh, 20rem)"
  push-to-whisper-hover:
    backgroundColor: "{colors.primary-hover}"
    textColor: "{colors.on-primary}"
  push-to-whisper-recording:
    backgroundColor: "{colors.rec}"
    textColor: "{colors.on-state}"
  push-to-whisper-disabled:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.muted}"
  status-light-waiting:
    backgroundColor: "{colors.muted}"
    size: "0.625rem"
  status-light-ok:
    backgroundColor: "{colors.ok}"
    size: "0.625rem"
  status-light-err:
    backgroundColor: "{colors.text}"
    size: "0.625rem"
  plan-available:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.text}"
    rounded: "{rounded.none}"
    padding: "1.75rem"
  plan-planned:
    backgroundColor: "{colors.desk}"
    textColor: "{colors.muted}"
    rounded: "{rounded.none}"
    padding: "1.75rem"
  plan-status-go:
    backgroundColor: "{colors.text}"
    textColor: "{colors.bg}"
    typography: "{typography.label}"
    padding: "0.3rem 0.5rem"
  transcript:
    backgroundColor: "{colors.bg}"
    textColor: "{colors.text}"
    rounded: "{rounded.none}"
    padding: "1rem"
---

# Design System: Mumb

## Overview

**Creative North Star: "The Prompt Book"**

Mumb is drawn as a stage manager's prompt book, set in monochrome. The product is the prompter: you whisper the line and it lands at the cursor on cue. On the landing, one ruled sheet lies on a grey desk. Every section is a scene with a cue number in a ruled left margin, and a cue mark beside its heading that waits in outline (STBY) and fires solid (GO) as the scene scrolls into view. The hero ends with a dictated sentence typing itself at a block caret. The app borrows the same book for a working tool: the connection status is a cue light, and push to whisper is one large solid square that turns red while held.

The world is built from very few materials. One typeface, OpenMono, in two weights. A neutral grey ladder that exists twice, once for light and once for dark, and follows the system with a manual toggle. Square corners everywhere, 1px hairlines for structure, and no shadows. Colour is not decoration and carries exactly two meanings: green means the computer is connected, red means the microphone is recording. This palette replaced an earlier cobalt blue world with Courier Prime and Archivo, which the owner rejected; the thesis also refuses the dark developer-tool landing with a glowing accent, a centred headline and a row of equal cards.

Density splits by job. The landing reads like a script: wide scene padding (6rem), measures held to 60 to 62 characters, headlines at regular weight. The app is compact and one-handed: a single column no wider than 32rem, thumb-sized controls (2.75rem minimum, 3rem for primary ones), and one dominant control that takes the remaining height.

**Key Characteristics:**
- One monospace family (OpenMono 400 and 700) sets every word, with ligatures off.
- Monochrome greys in mirrored light and dark themes; green only for connected, red only for recording.
- On the landing the sheet is always the lighter plane, lifted one step above the desk in both themes.
- Radius 0 everywhere, enforced by the global reset.
- 1px hairlines and tonal steps instead of shadows.
- Cue marks (STBY outline, GO solid), Q numbers and leader lines as the signature device.
- State always spoken in words as well as colour.

## Colors

A neutral grey ladder used twice, light and dark as mirror images, with green and red held back for two live facts.

Every role below has a light value and a dark twin (the `-dark` token). Components reference the light names; under dark the same roles resolve to their twins, so a component is written once.

### Primary
- **Ink** (#1a1a1a light, #ededed dark): The `primary` and `text` roles share this value. Headlines, body ink, the primary button, the Copy segment, the push-to-whisper square at rest, the solid GO cue mark, the current cue nav chip, selected segments, the error status light, and every outline that marks something you can act on (command bar, outline buttons, available plan, step numbers, filled transcript).
- **Ink Hover** (#383838 light, #cfcfcf dark): `primary-hover`. The one hover step for solid ink controls: primary button, Copy segment, push to whisper.
- **On Ink** (#fafafa light, #0c0c0c dark): `on-primary`. Text and icons on solid ink. It equals Paper, so solid controls read as holes punched through the page.

### Secondary
- **Cue Green** (#15803d light, #22c55e dark): `ok`. One meaning only: the status light while the computer is connected.

### Tertiary
- **Cue Red** (#dc2626 light, #ef4444 dark): `rec`. One meaning only: the push-to-whisper square while it is held and recording. Text on it uses `on-state`.

### Neutral
- **Sheet** (#fafafa light, #161616 dark): `sheet`. The landing's working plane: the ruled sheet, the command bar, the measurement tracks, the available plan, and the whole page ground below 1024px. In both themes it is the lighter of the two landing planes, so the sheet sits one step above the desk.
- **Desk** (#f0f0f0 light, #0c0c0c dark): `desk`. What the landing sheet lies on: the wing on desktop, the surround, the close section, and the planned Pro card.
- **Paper** (#fafafa light, #0c0c0c dark): `bg`. The app's ground and the root background: the app body, inputs, segments, toggles, outline buttons, the transcript. It is also the light half of every inversion (GO mark, current nav chip, selected segment, Copied).
- **Desk Grey** (#f0f0f0 light, #161616 dark): `surface`. The one-step tone for bars: the landing's folded top bar below 1023px (so it matches the theme-color meta), the app bar, the desktop note, and every disabled control, including push to whisper before a computer is connected. The `theme-color` metas use these two values so browser chrome matches the app bar.
- **Second Ink** (#3d3d3d light, #c4c4c4 dark): `text-2`. Running prose: the hero lede, scene bodies, step bodies, spec definitions. Steps the eye down from headlines without dropping to grey.
- **Pencil Grey** (#6b6b6b light, #8f8f8f dark): `muted`. Secondary words: the second line of the headline, Q numbers, STBY marks, nav items at rest, captions, labels, placeholders, the `$` prompts, the footer, unmeasured bars, the waiting status light. Measures 5.11:1 on Paper and 4.68:1 on Desk Grey in light; 6.05:1 and 5.6:1 in dark.
- **Hairline** (#e0e0e0 light, #2c2c2c dark): `rule`. Structure only: scene dividers, the cue margin rule, list row rules, the sheet border, section rules in the app, the rule above the app's command line. Never used as text and never as the edge of a control.
- **Control Edge** (#858585 light, #666666 dark): `rule-strong`. Edges of things you press or type into that are not yet active (the theme toggle, the app language group, toggles at rest, the text input, measurement tracks), the planned plan's dashed border, and the cue leaders beside headings. Measures 3.54:1 on Paper and 3.24:1 on Desk Grey in light; 3.41:1 and 3.15:1 in dark.
- **On State** (#ffffff light, #0c0c0c dark): `on-state`. Text and icons on Cue Red while recording (4.83:1 in light, 5.2:1 in dark).

### Named Rules
**The Live Wire Rule.** Hue carries two facts and nothing else: green while the computer is connected, red while the microphone is recording. A finished copy, a failed connection and every emphasis are said in greys and words.

**The Mirror Rule.** Every colour token exists twice, and both values are declared in three places: the `:root` block, the `prefers-color-scheme: dark` block for `:root:not([data-theme="light"])`, and `:root[data-theme="dark"]`. A new role is not added until its dark twin is chosen.

**The Inversion Rule.** Selection, the current nav chip, a selected segment, the GO mark, outline-button hover and the Copied state all invert the same pair: Ink and Paper trade places. Emphasis is made by swapping the two ends of the ladder, never by adding a tint.

## Typography

**Display Font:** OpenMono (with ui-monospace, SFMono-Regular, Menlo, Consolas, Liberation Mono, monospace)
**Body Font:** OpenMono (same stack)
**Label/Mono Font:** OpenMono; one family sets everything, including labels, numbers and commands.

**Character:** OpenMono is Anomaly's open source monospace built on Iosevka (SIL OFL 1.1, license in `public/fonts/OpenMono-OFL.txt`), self-hosted as Latin subsets of the regular and bold cuts with `font-display: swap`, the regular cut preloaded. Every glyph is one cell wide and contextual alternates are switched off on the root (`font-feature-settings: "calt" 0`), so commands and code read character by character. Regular weight carries the voice, including headlines; bold marks what you would type or check.

### Hierarchy
- **Display** (400, clamp(2.1rem, 1rem + 3vw, 3.5rem), line height 1.1, tracking -0.04em): The landing h1 only. Two sentences, each set as its own balanced block line: the instruction in Ink, the line where the text lands in Pencil Grey.
- **Headline** (400, clamp(1.5rem, 1.1rem + 1.3vw, 2.25rem), line height 1.2, tracking -0.035em): Scene headings and the closing heading, max 24em (18em in the close).
- **Price** (400, 3rem, line height 1, tracking -0.03em, tabular): The Free plan price only.
- **Wordmark** (700, 1.75rem, line height 1, tracking -0.04em): "Mumb" in the wing; 1.5rem in the folded bar, 1.375rem in the app bar.
- **PTT** (400, 1.375rem, line height 1.2, tracking -0.03em): The push-to-whisper label.
- **Title** (700, 1.25rem, tracking -0.03em): Plan names. The app host title is its sibling (700, 1.125rem, line height 1.25, tracking -0.02em).
- **Subtitle** (700, 1.0625rem, line height 1.35, tracking -0.01em): Step titles.
- **Command** (700, 1.125rem): The install command in the command bar (1rem on phones). Siblings: measured values (700, 1rem) and the app's command line (700, 0.9375rem).
- **Lede** (400, 1.0625rem, line height 1.65): The hero subline in Second Ink, max 60ch; 1rem on phones. The filled transcript uses the same size at line height 1.55.
- **Body** (400, 1rem, line height 1.7): Scene prose, step bodies, spec definitions, in Second Ink, max 62ch. The example line and the text input use 1rem.
- **Small** (400, 0.875rem, line height 1.55): Buttons, cue nav items, the follow-up line under the command, measurement rows, the empty transcript hint.
- **Meta** (400, 0.8125rem, line height 1.55): Captions, the footer, language links, the status word, toggle labels, segment labels, host hints, the raw transcript, the desktop note.
- **Label** (400, 0.75rem, tracking 0.06em, uppercase): Cue marks, the example caption, setting labels, plan status chips, toggle ON/OFF, the Activity summary. Spec terms use the same label at 700. Q numbers and the app language buttons use 0.75rem at 0.04em without uppercase.

### Named Rules
**The Regular Headline Rule.** Headlines stay at weight 400 with tight negative tracking (-0.035em to -0.04em). Bold is reserved for the wordmark, plan and step titles, the host title, commands, measured values, spec terms, and an active toggle's ON.

**The Sentence Line Rule.** A heading of two sentences sets each sentence on its own block line, balanced. A heading of one sentence binds its last two words with a no-break space, so no word is left alone on the last line. Both rules hold in English and Spanish.

**The Two Cuts Rule.** Only OpenMono 400 and 700 ship. Never ask for 300, 500, 600 or italic; the browser would synthesize them. Emphasis comes from weight, Ink against Pencil Grey, or inversion.

**The Typed Case Rule.** Labels are uppercased by CSS (`text-transform: uppercase`, 0.04 to 0.06em tracking). Source strings stay in sentence case in English and Spanish, so translations and screen readers receive ordinary text.

**The Counted Numbers Rule.** Anything that counts or measures uses tabular numerals: Q numbers, step numbers, measured dB values, the price, the status word. Spanish values use a decimal comma (29,9 dB, 0 $).

## Layout

**Landing, desktop (1024px and wider).** A three-column grid on Desk: the wing (17.5rem), the sheet (up to 76rem), and the leftover space. The wing is sticky at full viewport height and stacks the wordmark, the cue nav (which takes the free height) and, at the bottom, Open the app at full width above a row with the EN/ES links and the theme toggle. The sheet is Sheet with a 1px Hairline border, inset 1.5rem from the top and clamp(1.5rem, 3vw, 3rem) from the right; its bottom edge runs off into the close section.

**The cue margin.** Each scene is divided from the next by a Hairline and carries an 8rem left margin marked by a vertical Hairline. The script column sits in a 2.75rem gutter after it, with 6rem top and 6.5rem bottom padding (5.5rem in the hero) and a max width of 60rem. The cue aside (Q number, cue mark, and a leader line) hangs in the margin, aligned to the heading's first line. Beside a heading the leader is Control Edge and stops 0.5rem short of the text. Beside the install command the leader is Ink and runs all the way to the command bar's edge.

**Measures and rhythm.** Lede 60ch, body 62ch, headline 24em, command bar 34rem, example 42rem. Blocks under a heading start 3rem below it (steps, bars, spec list, plans); the lede sits 1.75rem under the h1, the command row 2.5rem under the lede, the example 2.75rem under the command. List rows are separated by Hairlines with their own vertical padding (steps 1.75rem, spec rows 1.5rem, measurement rows 1.1rem). The close section sits outside the sheet on Desk, aligned to the script column (6rem top, 5rem bottom), followed by a Hairline-topped footer.

**Tablet (1023px and narrower).** The grid becomes one column and the page ground becomes Sheet. The wing folds into a static top bar on Desk Grey (`surface`, matching the theme-color meta) with a bottom Hairline: wordmark at the left, and at the right the language links, the theme toggle and Open the app (2.75rem tall). The cue nav is hidden. The sheet loses its border and inset. Cue margin 6rem, gutter 2rem.

**Phone (639px and narrower).** The cue margin narrows to a 2.5rem rail and the gutter to 1.25rem. Cue marks stand upright in the rail (`writing-mode: vertical-rl`, rotated 180 degrees); Q numbers and leader lines are hidden. Scene padding drops to 3.5rem top and 4rem bottom (2.75rem and 3.5rem in the hero). Measurement rows stack the label above the track and value; spec rows and plans become single columns; the command text drops to 1rem.

**Very narrow (359px and narrower).** The landing bar hides its language links; the app stacks its two toggles and narrows the language buttons to 2.25rem.

**App.** A sticky bar on Desk Grey with a bottom Hairline holds the wordmark at the left and, at the right, the status light, the EN/ES group and the theme toggle. Below it a single column on Paper, max 32rem, centred, padded 1rem at the sides and respecting safe-area insets. Sections stack in a fixed order (host, settings, push to whisper, transcript, typed text, activity), each closed by a Hairline and padded 1.125rem vertically. The push-to-whisper section grows to fill the remaining height. From 640px the column gains 1.5rem top padding and the bar 1.5rem side padding. On a device with a fine pointer and hover, a note at the top says the screen is made for a phone.

**Touch.** Every interactive element is at least 2.75rem (44px) tall; primary controls, toggles, the input and action buttons are 3rem (48px).

### Named Rules
**The Cue Margin Rule.** Every landing scene owns a cue row: a Q number, a cue mark and a leader line in the ruled margin, beside its heading. A new scene gets the next Q number and an entry in the cue nav.

**The One Column Rule.** The app is one column no wider than 32rem at every width, built for a thumb. Wider screens add space around it, not more columns.

## Elevation & Depth

The system is flat. There is no `box-shadow`, blur, glow or gradient anywhere. Depth comes from two things: a step on the grey ladder and a 1px rule. On the landing the two planes have their own tokens so the order holds in both themes: the sheet (#fafafa on #f0f0f0 in light, #161616 on #0c0c0c in dark) is always one step lighter than the desk, so it reads as lifted toward the reader rather than sunk into the page. Things that are not available yet carry a dashed edge on the lower tone (the planned plan on Desk, push to whisper before a computer is connected on Desk Grey); disabled buttons sit on Desk Grey with a Hairline edge.

Physical feedback is a movement, not a shadow: buttons, segments, toggles and the Unpair button drop 1px while pressed (`translateY(1px)`, 0.12s), and push to whisper shrinks to 0.985 while held.

### Named Rules
**The Flat Sheet Rule.** No shadow, blur or gradient, at rest or on hover. Depth is one step on the grey ladder plus a 1px rule.

**The Lifted Sheet Rule.** On the landing the sheet is always the lighter plane and the desk the darker one, in light and in dark. Use `--sheet` and `--desk` for the two planes, never `--bg` and `--surface`, whose order flips between themes.

## Shapes

Everything is square. The global reset sets `border-radius: 0 !important` on every element and pseudo-element, so focus rings, inputs, buttons, chips and markers all keep hard corners. Borders are 1px. A solid Ink edge means actionable or live (command bar, outline buttons, available plan, step numbers, segments, the filled transcript). A Hairline edge means structure. A Control Edge outline means a control at rest. A dashed edge means not yet.

Square markers recur at every scale: plan bullets (0.45rem squares, filled Ink for available, outlined Pencil Grey for planned), the status light (a filled 0.625rem square with no border), the toggle box (0.875rem), step numbers (2.25rem boxes), the block caret (0.6em by 1.2em), and the favicon (an Ink square with a Paper cursor bar, following the system scheme). Icons are inline SVG strokes (1.6 to 1.75 wide, no fill) built from square geometry where they can be: the microphone body is a rectangle, the sun's core is a square. Curves appear only where the drawing needs them (the moon's crescent, the microphone's stand). The Activity disclosure chevron is two 1px borders of a square, rotated.

### Named Rules
**The Square Corner Rule.** Radius is 0 on every element; the reset enforces it. Curves live only inside icon drawings, never on a box.

**The Dashed Means Not Yet Rule.** A dashed border marks something that is not available: the planned Pro plan, push to whisper before a computer is connected. Dashes are never decoration.

## Components

### Cue Mark (signature)
The prompt book's cue light, in two states.
- **Shape:** an inline box at least 3.4em wide and 2em tall, 1px border in `currentColor`, Label type (0.75rem, 400, 0.06em, uppercase), square.
- **STBY:** Pencil Grey text and border on a transparent ground.
- **GO:** solid Ink ground, Paper text, Ink border.
- **Behaviour:** on the landing, scene marks start at STBY and flip to GO once, when the scene's mark enters the viewport above its bottom 30% (0.35s colour transition). The hero headline's mark stays STBY; the mark beside the install command is GO from the start. On phones the mark stands upright in the cue rail. Spanish uses "Prev" and "Va".
- **In the app:** the push-to-whisper square shows STBY (outlined in its own text colour) while held, and GO (solid On Ink with Ink text) for 1.2 s after a clip is sent.

### Cue Nav
- **Style:** an ordered list of the five scenes in the wing, each row a 2.75rem-tall grid of a Q number and a label, rows separated by Hairlines (top and bottom of the list too). Small type, Pencil Grey at rest.
- **Hover / current:** the label turns Ink; the current scene's Q number becomes a solid Ink chip with Paper text. The current scene is the one crossing the middle band of the viewport.
- **Mobile:** hidden below 1024px.

### Buttons
- **Shape:** square, 1px border, min height 3rem, Small type (0.875rem).
- **Primary:** solid Ink with On Ink text, padding 0 1.25rem (Open the app, Get the command, Paste and Enter). In the folded landing bar it is 2.75rem tall with 1rem (0.75rem on phones) side padding.
- **Primary hover:** Ink Hover ground and border, 0.2s.
- **Outline:** Paper ground, Ink border and text (Paste, Unpair). Hover inverts to Ink ground, Paper text.
- **Pressed:** 1px drop.
- **Disabled:** Desk Grey ground, Hairline border, Pencil Grey text, not-allowed cursor.
- **Focus:** the global ring, 2px solid Ink, offset 3px.

### Command Bar (signature)
- **Style:** a 3.5rem-tall strip with a 1px Ink border on Sheet. A Pencil Grey `$` prompt, the command in Command type (bold Ink, scrolling horizontally if it overflows), and a Copy segment at the right, separated by a 1px Ink rule.
- **Copy:** solid Ink with On Ink text, min width 6.5rem (5.25rem on phones); hover Ink Hover.
- **Copied:** the segment inverts to Paper with Ink text and reads Copied for 1.8 s, announced through a polite live region, then reverts. No hue.
- **No clipboard:** when the browser refuses clipboard access, the command text is selected, the segment reads Cmd+C for 2.5 s, and the live region says "Press Cmd+C or Ctrl+C to copy." ("Pulsa Cmd+C o Ctrl+C para copiar." in Spanish).
- **Placement:** beside the GO mark in the hero, and again in the close section.

### Host (app)
- **Unpaired:** the title "Pair this phone" ("Empareja este móvil") in bold 1.125rem, a Meta hint in Pencil Grey, then the command as a line, not a box: a Hairline above it, a Pencil Grey `$` prompt at regular weight, and the command in bold 0.9375rem Ink that selects whole on tap.
- **Paired:** the computer's name as the title, "Paired · id" (or "Pairing") as the hint, the command line hidden, and an outline Unpair button (2.75rem tall, Meta type) at the right.

### Theme Toggle
- **Style:** a 2.75rem square, 1px Control Edge border, transparent ground, Ink icon (1.125rem). Shows a moon in light (the way to dark) and a square-cored sun in dark (the way to light).
- **Hover:** inverts to Ink ground, Paper icon, 0.15s.
- **Behaviour:** the page follows `prefers-color-scheme` until the toggle is used. A click flips the effective theme, sets `data-theme` on the root, saves the choice in `localStorage` under `mumb_theme`, sets `aria-pressed` (true in dark), and updates the `theme-color` metas (#f0f0f0 light, #161616 dark). An inline script in the head applies a saved choice before first paint, so there is no flash. The toggle resyncs when the system scheme changes. The same component and script serve the landing, `/app`, and the daemon-served phone page.

### Language Switch
- **Landing:** plain links (EN / ES in the wing, English / Español in the footer), Meta type, 0.04em tracking, 2.75rem tall. Pencil Grey at rest; hover Ink; the current language is Ink with a 1px underline offset 0.35em.
- **App:** a segmented pair inside a 1px Control Edge border; buttons 2.75rem wide, Label size without uppercase; the pressed one is solid Ink with Paper text.

### Segmented Control
- **Style:** a row of buttons sharing one 1px Ink border, divided by 1px Ink rules, each at least 3.25rem by 2.75rem on Paper, Meta type (Dictation: Auto / ES / EN).
- **Active:** solid Ink, Paper text, 0.15s. `aria-pressed` follows.

### Toggles
- **Style:** a 3rem-tall button laid out as a square box, a label, and a state word (ON/OFF, in Spanish Sí/No) in Label type. 1px Control Edge border on Paper, two per row.
- **On:** the border and the box turn Ink, the box fills Ink, the state word turns Ink and bold.
- **Off:** box outlined in Control Edge, state word in Pencil Grey.

### Inputs / Fields
- **Style:** full width, 3rem tall, 1px Control Edge border, Paper ground, Body type, padding 0 0.875rem, Pencil Grey placeholder ("Text for your cursor", "Texto para tu cursor"). A Label-style caption sits above ("Send typed text").
- **Focus:** the border turns Ink and a 1px inset Ink outline doubles it (offset -2px), 0.15s.

### Status Light
The connection shown as a cue light, always with its word.
- **Style:** a filled 0.625rem square with no border beside the status word in Meta type, 2.75rem tall, tabular, ellipsis if it overflows.
- **Waiting (starting, not paired, connecting, computer offline, unpaired):** the square is Pencil Grey.
- **Connected:** the square is Cue Green; the word names the transport and, once measured, the round trip ("Connected · LAN · 42 ms").
- **Failed (disconnected, pairing rejected, HTTPS needed):** the square is Ink; the word says what failed.

### Push to Whisper (signature)
- **Shape:** one large square-cornered button filling the column, min height clamp(13rem, 38dvh, 20rem), padding 1.5rem, a microphone icon (28px) above the PTT label.
- **Ready:** solid Ink with On Ink text; hover Ink Hover. Label "Hold to whisper".
- **Recording (while held):** Cue Red ground and border with On State text, scaled to 0.985, label "Release to send", STBY mark in the top-left corner, and a level meter along the bottom (0.375rem track at 25% of the text colour, fill in the text colour).
- **Sent:** returns to Ink and shows a solid GO mark for 1.2 s.
- **Disabled (until a paired computer is connected):** Desk Grey with a 1px dashed Control Edge border and Pencil Grey text.
- **Touch:** text selection, callouts and touch scrolling are off on the button.

### Transcript
- **Empty:** a box with a Hairline border, the placement hint in Small type, Pencil Grey.
- **Filled:** the border turns Ink and the dictated text is set at 1.0625rem, line height 1.55, in Ink. When AI cleanup changed the words, the raw original follows under a Hairline in Meta type, Pencil Grey.

### Plans
- **Available:** 1px Ink border on Sheet, padding 1.75rem, a solid Ink status chip ("Available now", Label type), the price, Ink bullet squares, and a primary button.
- **Planned:** a dashed Control Edge border on Desk, an outlined status chip ("Planned"), a note in Pencil Grey instead of a price, outlined bullet squares, Pencil Grey items, no button.
- **Layout:** two equal columns with a 1.5rem gap; one column on phones (padding 1.375rem).

### Measurement Bars
- **Style:** each row is a grid of label, track and value, separated by Hairlines. The track is 0.75rem tall with a 1px Control Edge border on Sheet; the fill is Pencil Grey, scaled to the row's dB against the best result. The value is bold Ink, tabular, right-aligned.
- **Highlight:** the Mumb row's fill and text turn Ink, text bold.
- **Gated:** an empty track and the word "Gated" with the measured level as a small Pencil Grey note.

### Steps and Spec List
- **Steps:** numbered rows separated by Hairlines; each number sits in a 2.25rem square with a 1px Ink border, followed by a Subtitle and Body text.
- **Spec list:** two columns (9rem term, definition), terms in bold Label type, definitions in Body, Second Ink; single column on phones.

### Example Line
A figure under the command: a Label caption above a Hairline, then a Pencil Grey `›` prompt, the dictated sentence in Ink, and a block caret in Ink blinking every 1.1 s. When motion is allowed, the line deletes itself and types the next example (about 34ms per character, 70ms on spaces, a 2.6 s hold).

### Activity Disclosure
A native details element whose summary is a 2.75rem-tall Label in Pencil Grey with a square chevron that rotates from pointing right to pointing down. The log below is 0.75rem Pencil Grey, scrolls inside 7.5rem, and keeps line breaks.

## Do's and Don'ts

### Do:
- **Do** set every word in OpenMono at 400 or 700, with `"calt" 0`, through `var(--font-mono)`.
- **Do** take every colour from the token set and declare its dark twin in all three theme blocks (`:root`, the dark media block for `:root:not([data-theme="light"])`, and `:root[data-theme="dark"]`).
- **Do** build landing planes from `--desk` and `--sheet`, and app planes from `--bg` and `--surface`.
- **Do** carry the theme machinery onto any new page: the inline pre-paint script reading `mumb_theme`, the ThemeToggle component, `wireThemeToggle()`, and the two `theme-color` metas (#f0f0f0 light, #161616 dark).
- **Do** give every new landing scene a cue row (Q number, STBY mark that fires to GO, leader line) and a cue nav entry.
- **Do** set two-sentence headings one sentence per line, and bind the last two words of a one-sentence heading with a no-break space.
- **Do** say every state in words as well as colour: the status word, ON/OFF, Copied, Release to send.
- **Do** use a 1px Ink edge for things that act, a Hairline for structure, Control Edge for controls at rest, and a dash for what is not available yet.
- **Do** keep interactive targets at 2.75rem or more and primary app controls at 3rem.
- **Do** check every new label in Spanish, which runs longer ("Mantén para susurrar", "Emparejamiento rechazado", "Enter automático").
- **Do** respect reduced motion: transitions collapse to near zero, the example line stops typing, and smooth scrolling only runs when motion is allowed.

### Don't:
- **Don't** round a corner anywhere: no pills, no rounded cards, no rounded focus rings.
- **Don't** add shadows, glows, blur or gradients.
- **Don't** introduce a brand hue or accent; the owner replaced the cobalt blue palette with monochrome.
- **Don't** use green for anything but connected or red for anything but recording: not for success, errors, warnings or emphasis.
- **Don't** bring back Courier Prime, Archivo or any second family, and don't request weights OpenMono does not ship.
- **Don't** build the dark developer-tool landing with a glowing accent, a centred headline and a row of equal cards.
- **Don't** use em dashes in copy or interface strings; use a full stop, a colon, or a middle dot ("Connected · LAN").
- **Don't** present a planned item as available: planned things use the dashed Desk treatment, outlined bullets, and no price.
- **Don't** use colour as the only signal of a state.
