---
name: Mumb
description: Private whisper dictation from your phone to your cursor.
colors:
  blue: "#2340c4"
  blue-deep: "#1a3199"
  blue-ink: "#d4dcff"
  blue-rule: "rgba(212, 220, 255, 0.32)"
  stby: "#c9361d"
  go: "#127a48"
  stby-light: "#ff8a70"
  go-light: "#5fe39a"
  paper: "#fbfbf8"
  paper-2: "#f0f1ec"
  ink: "#16181c"
  graphite: "#4f535a"
  rule: "#d2d5da"
  rule-strong: "#8a8e95"
  white: "#ffffff"
typography:
  display:
    fontFamily: "Courier Prime, Courier New, ui-monospace, monospace"
    fontSize: "clamp(2.25rem, 1.05rem + 3.2vw, 3.875rem)"
    fontWeight: 700
    lineHeight: 1.06
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Courier Prime, Courier New, ui-monospace, monospace"
    fontSize: "clamp(1.75rem, 1.2rem + 1.5vw, 2.5rem)"
    fontWeight: 700
    lineHeight: 1.12
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Courier Prime, Courier New, ui-monospace, monospace"
    fontSize: "1.5rem"
    fontWeight: 700
    letterSpacing: "-0.01em"
  command:
    fontFamily: "Courier Prime, Courier New, ui-monospace, monospace"
    fontSize: "1.375rem"
    fontWeight: 700
  script:
    fontFamily: "Courier Prime, Courier New, ui-monospace, monospace"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.45
  lede:
    fontFamily: "Archivo, ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "1.1875rem"
    fontWeight: 400
    lineHeight: 1.55
  body:
    fontFamily: "Archivo, ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.6
  body-sm:
    fontFamily: "Archivo, ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.5
  button:
    fontFamily: "Archivo, ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 600
  label:
    fontFamily: "Archivo, ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 700
    letterSpacing: "0.08em"
  label-cue:
    fontFamily: "Archivo, ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "0.6875rem"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "0.08em"
rounded:
  none: "0px"
spacing:
  control-gap: "0.625rem"
  stack: "1rem"
  app-section: "1.125rem"
  row: "1.5rem"
  row-loose: "1.75rem"
  block: "3rem"
  scene: "6rem"
  gutter: "2.75rem"
  margin-w: "8rem"
  wing-w: "17.5rem"
components:
  button-blue:
    backgroundColor: "{colors.blue}"
    textColor: "{colors.white}"
    typography: "{typography.button}"
    rounded: "{rounded.none}"
    padding: "0 1.25rem"
    height: "3rem"
  button-blue-hover:
    backgroundColor: "{colors.blue-deep}"
  button-paper:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    rounded: "{rounded.none}"
    padding: "0 1.25rem"
    height: "3rem"
  button-paper-hover:
    backgroundColor: "{colors.white}"
  button-outline:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    rounded: "{rounded.none}"
    padding: "0 0.75rem"
    height: "3rem"
  button-outline-hover:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
  button-disabled:
    backgroundColor: "{colors.paper-2}"
  command-bar:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.command}"
    rounded: "{rounded.none}"
    height: "3.75rem"
  command-copy:
    backgroundColor: "{colors.blue}"
    textColor: "{colors.white}"
    typography: "{typography.button}"
    padding: "0 1.25rem"
    width: "6.5rem"
  command-copy-hover:
    backgroundColor: "{colors.blue-deep}"
  command-copy-copied:
    backgroundColor: "{colors.go}"
  command-copy-on-blue:
    backgroundColor: "{colors.ink}"
  cue-mark-stby:
    textColor: "{colors.stby}"
    typography: "{typography.label-cue}"
    rounded: "{rounded.none}"
    padding: "0 0.5em"
    height: "1.9em"
  cue-mark-go:
    backgroundColor: "{colors.go}"
    textColor: "{colors.white}"
    typography: "{typography.label-cue}"
    rounded: "{rounded.none}"
    padding: "0 0.5em"
    height: "1.9em"
  segmented:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "0 0.75rem"
    height: "2.75rem"
  segmented-active:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
  toggle:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "0 0.75rem"
    height: "3rem"
  toggle-box-on:
    backgroundColor: "{colors.blue}"
    size: "1rem"
  input-text:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "0 0.875rem"
    height: "3rem"
  status-light:
    textColor: "{colors.white}"
    rounded: "{rounded.none}"
    padding: "0 0.25rem"
    height: "2.75rem"
  status-light-dot-ok:
    backgroundColor: "{colors.go-light}"
    size: "0.75rem"
  status-light-dot-err:
    backgroundColor: "{colors.stby-light}"
    size: "0.75rem"
  host-command:
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "0.375rem 0.625rem"
  desktop-note:
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "0.875rem 1rem"
  push-to-whisper:
    backgroundColor: "{colors.blue}"
    textColor: "{colors.white}"
    rounded: "{rounded.none}"
    padding: "1.5rem"
    height: "clamp(13rem, 38dvh, 20rem)"
  push-to-whisper-hover:
    backgroundColor: "{colors.blue-deep}"
  push-to-whisper-recording:
    backgroundColor: "{colors.stby}"
    textColor: "{colors.white}"
  push-to-whisper-disabled:
    backgroundColor: "{colors.paper-2}"
    textColor: "{colors.graphite}"
  push-to-whisper-cue-stby:
    textColor: "{colors.white}"
    typography: "{typography.label-cue}"
    rounded: "{rounded.none}"
    padding: "0 0.5em"
    height: "1.9em"
  push-to-whisper-cue-go:
    backgroundColor: "{colors.white}"
    textColor: "{colors.blue}"
    typography: "{typography.label-cue}"
    rounded: "{rounded.none}"
    padding: "0 0.5em"
    height: "1.9em"
  transcript:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.script}"
    rounded: "{rounded.none}"
    padding: "1rem"
  cue-nav:
    backgroundColor: "{colors.blue}"
    textColor: "{colors.blue-ink}"
    padding: "0.8rem 0"
  cue-nav-active:
    textColor: "{colors.white}"
  plan-card:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "1.75rem"
  plan-card-planned:
    backgroundColor: "{colors.paper-2}"
    textColor: "{colors.graphite}"
---

# Design System: Mumb

## Overview

**Creative North Star: "The Prompt Book Under Worklight"**

Mumb is drawn as a stage manager's prompt book lit by backstage worklight. A saturated worklight blue owns the large fields (the landing's wing and closing field, the app's top bar, the push-to-whisper control), and one sheet of off-white script paper lies over it, ruled with hairlines and a cue margin. Text is graphite and near-black ink. The line that gets spoken, typed or measured (headline, install command, example dictation, transcript) is set in Courier Prime like a script; everything that explains or operates is set in Archivo. Red and green exist only as cue lights: square STBY and GO marks, and live connection or recording states.

The system is flat, square and ruled. There are no rounded corners anywhere (a global reset forces radius to zero), no shadows, no gradients and no glow. Depth comes from one move only: the paper sheet laid inset on the blue, with the blue closing field below it. Structure comes from 1px hairline rules; things you can touch or that hold a value carry a heavier 1.5px stroke. Density is calm on the landing (6rem scene padding, a 60rem script column) and compact in the app (a single 32rem column of hairline-divided sections sized for one thumb).

This world replaced an earlier dark, rounded, glowing developer-tool look, and that look is the confirmed anti-reference: a dark page with a glowing accent, a centred headline and a row of equal rounded cards.

**Key Characteristics:**
- Worklight blue fields with one ruled paper sheet laid over them.
- Courier Prime for the script line, Archivo for prose and controls.
- Square everything, enforced globally; 1px rules for structure, 1.5px strokes for objects.
- Cue marks in the margin flip from STBY to GO as each scene arrives.
- Red and green only as cue lights, and every state is named in text.
- No shadows; the only depth is the paper sheet inset on blue.

## Colors

One saturated blue against warm-neutral paper and cool ink, with a red and green pair held back for cues.

### Primary
- **Worklight Blue** (#2340c4): The field color. Fills the landing wing, the closing section, the app's sticky top bar, the push-to-whisper control at rest, primary buttons, and the Copy segment of the command bar. On paper it marks only a few things: the second headline line where the text "lands", the example prompt and caret, the highlighted measurement bar and value, filled list bullets, active toggle boxes, and the focus ring. It is also the theme color, the selection background, the text caret and the form accent color.
- **Deep Worklight** (#1a3199): The hover state for anything filled with Worklight Blue (primary buttons, the Copy segment, the push-to-whisper control).
- **Worklight Ink** (#d4dcff): Secondary text on blue: inactive cue-nav items, inactive language links, footer text, the closing link's hover. Lamp White carries active and primary text on blue.
- **Worklight Hairline** (rgba(212, 220, 255, 0.32)): The 1px ruling on blue fields: cue-nav dividers, the footer's top rule, the frame of the app's language switch.

### Secondary (cue lights)
- **Standby Red** (#c9361d): STBY on paper. The hollow cue mark beside each heading before it fires, and the whole push-to-whisper control while it is held.
- **Go Green** (#127a48): GO on paper. The filled cue mark beside the install command and each fired heading, the leader rule from that mark to the command bar, the Copy segment after a successful copy, and the "Available now" plan stamp.
- **Lit Standby** (#ff8a70): STBY drawn on the blue field, where Standby Red would sink. The app bar's status square: a hollow outline while starting, connecting, offline, unpaired or waiting for a scan, and a filled square on an error. It holds about 3.5:1 against Worklight Blue.
- **Lit Go** (#5fe39a): GO drawn on the blue field. The app bar's filled status square when connected, about 5:1 against Worklight Blue.

### Neutral
- **Script Paper** (#fbfbf8): The sheet. Page background on both surfaces and the interior of the command bar, cards, inputs, segmented controls and toggles.
- **Reserved Paper** (#f0f1ec): A second, slightly greyer sheet for what is not available: the planned Pro card, disabled buttons, the disabled push-to-whisper control. Also the scrollbar track.
- **Prompt Ink** (#16181c): Headlines, the command text, transcript text, strokes on paper objects (command bar, step numbers, plan cards, segmented control, outline buttons) and the filled active segment.
- **Graphite** (#4f535a): Running prose, ledes, captions, Q numbers, uppercase labels, fills for non-highlighted measurements, dashed strokes for planned or disabled objects, the scrollbar thumb.
- **Ruling Grey** (#d2d5da): 1px hairlines and passive frames: scene dividers, the cue margin's vertical rule, row rules in lists, measurement tracks, the empty transcript frame and the stroke of disabled buttons.
- **Control Grey** (#8a8e95): The resting frame of controls people press or type into (the text input and inactive toggles), about 3.2:1 against Script Paper so the control is identifiable without its label.
- **Lamp White** (#ffffff): Primary and active text on blue, text on filled blue, green and red, the status word in the app bar, the cue marks on the push-to-whisper control, selection text, the level meter fill. It is written as a literal in code, not a custom property.

### Named Rules
**The Worklight Rule.** Blue is a field, never a glow. It fills whole regions and primary controls, and on paper it is limited to a handful of marks that say "this is the line" or "this is the action". It never appears as a gradient, a tint wash, a halo or a shadow.

**The Cue Light Rule.** Standby Red and Go Green appear only inside square cue marks and live states (connection, recording, copied, available). They are never decoration, section color or illustration. On the blue field they switch to Lit Standby and Lit Go; on a field already filled with a cue color or with blue (the push-to-whisper control), cue marks are drawn in Lamp White.

**The Named State Rule.** Color never carries state alone. Every cue mark carries its word (STBY or GO in English, PREV or VA in Spanish), the status light carries a state word beside its square, toggles print ON or OFF, and hollow versus filled squares repeat the state in shape.

**The Control Frame Rule.** Anything people press or type into is framed at 3:1 or better against its ground: Control Grey at rest, Prompt Ink when on or active, Worklight Blue on focus. Ruling Grey is for structure and passive frames only.

## Typography

**Display Font:** Courier Prime (with Courier New, ui-monospace, monospace)
**Body Font:** Archivo (with ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif)
**Label Font:** Archivo, bold and uppercased

**Character:** Courier Prime is the typewritten script: bold at 700 and tightly tracked, it makes headlines read as lines to be spoken and the command read as something to type. Archivo is the stage manager's plain hand around it, neutral and legible, used for every explanation, control and label. Both are self-hosted woff2 subsets (latin and latin-ext) with swap display; the Courier Prime 700 and Archivo latin files are preloaded.

### Hierarchy
- **Display** (Courier Prime 700, clamp(2.25rem, 1.05rem + 3.2vw, 3.875rem), 1.06): The landing h1 only, set as two balanced lines with the second line in Worklight Blue.
- **Headline** (Courier Prime 700, clamp(1.75rem, 1.2rem + 1.5vw, 2.5rem), 1.12): Scene headings, at most 22em wide; the closing heading in white at 16em.
- **Title** (Courier Prime 700, 1.5rem): Plan names. Siblings at the same weight: the app's host name (1.25rem, 1.2), the push-to-whisper label (1.625rem, 1.15), the wordmark (2rem on the wing, 1.625rem in the folded bar, 1.5rem in the app) and the plan price (3rem, line height 1, -0.03em).
- **Command** (Courier Prime 700, 1.375rem): The install command inside the command bar (1.1875rem on phones). The app's unpaired host card repeats the command at 1rem, and measurement values use the same face at 1.0625rem.
- **Script** (Courier Prime 400, 1.125rem, 1.45): Dictated text: the transcript, the typing example line (at 1.5), and the activity log at 0.8125rem.
- **Lede** (Archivo 400, 1.1875rem, 1.55): The hero subline, at most 38em, in Graphite (1.0625rem on phones).
- **Body** (Archivo 400, 1.0625rem, 1.6): Scene prose, step bodies and spec definitions, 60 to 62ch, in Graphite. Step titles step up to Archivo 600 at 1.1875rem.
- **Body small** (Archivo 400, 0.9375rem, 1.5): Notes under the command, the empty transcript prompt, the app's desktop note (at 1.45), measurement row labels. Captions drop to 0.875rem.
- **Button** (Archivo 600, 0.9375rem): Buttons and the Copy segment; 0.875rem in compact contexts (folded bar, app secondary controls). Cue-nav links are Archivo 500 at 0.9375rem.
- **Label** (Archivo 700, 0.75rem, 0.08em, uppercase): App field labels, the activity summary, the example caption. Q numbers use 0.06em; spec terms use 0.8125rem.
- **Cue label** (Archivo 700, 0.6875rem, 0.08em, uppercase): Inside cue marks and plan status stamps.

### Named Rules
**The Script Line Rule.** Courier Prime sets only the line: what is said, typed, dictated, logged or measured (headlines, the command, transcripts, example dictation, the log, prices, dB values, the wordmark). The push-to-whisper label is the one control whose label is a script line. Explanatory prose, form labels and ordinary buttons are always Archivo.

**The Caps Are Cues Rule.** Uppercase is reserved for small Archivo 700 labels (0.6875 to 0.8125rem, 0.06 to 0.08em tracking) that name a cue, a status, a term or a field. Labels are authored in sentence case and uppercased by CSS, so translations stay intact. Caps never sit above a headline as a kicker.

**The Tabular Figures Rule.** Every number that is counted or compared (Q numbers, step numbers, dB values, the price, the round-trip time in the status light) uses tabular figures. Spanish copy uses decimal commas (29,9 dB, 0,3 s), and negative readings use the true minus sign (−120 dB).

## Layout

The landing is a prompt book spread. At 1024px and up a three-column grid places the sticky blue wing (17.5rem wide, full viewport height), then a stage column (up to 76rem), then any remaining width left blue. Inside the stage, the paper sheet is laid inset on the blue: 1.5rem of blue shows above it, clamp(1.5rem, 3vw, 3rem) of blue to its right, and its left edge meets the wing. The closing blue field follows directly below the sheet in the same column, so the page reads as one sheet resting on worklight. The wing stacks the wordmark, a ruled cue-list nav (Q1 to Q5) that takes the free height, then the Open the app button and the EN/ES switch at its foot.

The sheet is one ruled page. Each scene has an 8rem cue margin on the left, marked by a 1px vertical Ruling Grey line that runs the full height of the scene, and a script column of up to 60rem with a 2.75rem gutter. Scenes are divided by 1px top rules and padded 6rem top and 6.5rem bottom (5.5rem both for the hero). The cue aside (Q number and cue mark) sits in the margin, aligned to the first line of its heading, with a hairline leader running across to the text; beside the command bar the leader turns Go Green. Content blocks open 3rem below their heading. Lists are ruled: each row carries a top hairline and the list closes with a bottom hairline (steps, measurement bars, the spec list, the cue nav). The closing blue section carries the margin and gutter offsets so its content aligns with the script column above.

Responsive behavior on the landing:
- **1023px and below:** the wing folds into a top bar (wordmark left; language switch and a 2.75rem Open the app button right), the cue-list nav is hidden, the page background becomes paper, the sheet loses its inset and runs full width between the blue bar and the closing field, the cue margin narrows to 6rem and the gutter to 2rem.
- **639px and below:** the cue margin becomes a 2.5rem rail with a 1.25rem gutter. Cue marks stand upright in the rail (vertical writing, rotated to read bottom to top); Q numbers and leaders are hidden. Scene padding drops to 3.5rem top and 4rem bottom. Measurement rows put the label above the bar and value, spec rows become one column, and plan cards stack.
- **380px and below:** the folded bar's button and language links tighten.

The app is a single column, at most 32rem, centered on paper under a sticky blue bar that respects safe-area insets. Sections stack in a fixed order (host, settings, push-to-whisper, transcript, typed text, activity), each padded 1.125rem top and bottom and divided by a 1px hairline. The push-to-whisper section flexes to take the remaining height. Paired controls sit in two-column grids with 0.625rem gaps. At 640px and up the column gains 1.5rem of top padding and the bar 1.5rem of side padding. On screens driven by a mouse (hover: hover and pointer: fine) a blue-framed desktop note appears above the host section saying the screen is made for a phone; touch devices never see it. At 359px and below the toggles stack.

## Elevation & Depth

Flat. There are no shadows, blurs, gradients or glows anywhere in the system. Depth is conveyed by exactly one device: the paper sheet laid inset on the blue field. At 1024px and up the sheet stops 1.5rem below the top of the viewport and clamp(1.5rem, 3vw, 3rem) short of the stage's right edge, so blue frames it above and to the right, and the blue closing field runs on below it. Below 1024px the inset drops away and the same relationship is carried by the blue bar above the sheet and the blue closing field below it. Within the sheet, hierarchy comes from rules and strokes rather than layers: 1px hairlines divide, 1.5px strokes contain, and the second paper tone (Reserved Paper) marks what is set aside.

### Named Rules
**The Paper on Light Rule.** The only depth device is the inset paper sheet on blue. If a surface seems to need a shadow to separate it, give it a 1.5px Prompt Ink stroke or move it onto the other material; never add a second inset or offset layer.

## Shapes

Every corner is square. The base layout forces radius to zero on every element and pseudo-element, so there is no radius scale; the single token is none (0px). The form language is a ruled page:

- **Hairlines (1px):** Ruling Grey on paper, Worklight Hairline on blue. Structure only: scene and row dividers, the cue margin, cue leaders, measurement tracks.
- **Strokes (1.5px):** for objects that hold a value or take input: the command bar and the app's host command box, step numbers, plan cards, cue marks, the segmented control, toggles, inputs, buttons, status stamps and the desktop note (in blue). Control strokes are Control Grey at rest and Prompt Ink when on.
- **Dashed strokes (1.5px dashed Graphite):** for what is planned or unavailable: the Pro plan card and the disabled push-to-whisper control.
- **Squares as marks:** filled squares mean on or available (blue list bullets, a filled toggle box, the lit green connected light); hollow squares mean not yet (the hollow lit red standby light, unfilled bullets on the planned card, an empty toggle box). The favicon is a blue square with a single white bar.
- **Drawn glyphs stay square:** the activity disclosure chevron is two 1.5px borders rotated; the microphone icon is a square capsule on a square-ended stand, drawn as inline SVG with a 1.75 stroke.

### Named Rules
**The Square Corner Rule.** Radius is zero everywhere, without exception. This is a user-stated brand constraint and it is enforced globally in code; do not add a radius token or override it.

**The Dashed Means Not Yet Rule.** A dashed stroke on Reserved Paper is the system's single sign for planned or not available. Dashed strokes are never decorative.

## Components

Shared behavior: every transition uses one ease-out curve (cubic-bezier(0.16, 1, 0.3, 1)), at 0.12s for a press, 0.15s for app controls, 0.2s for landing hovers and 0.35s for the cue flip. Buttons and app controls drop 1px while pressed. The focus ring is a 2px Worklight Blue outline offset 3px, switching to white on blue fields. Under reduced motion every animation and transition collapses to near zero.

### Cue Mark (signature)
The prompt book's cue light, and the only place red and green live on the landing.
- **Shape:** a square box at least 3.2em wide and 1.9em high, 0.5em side padding, 1.5px stroke in the current color, Cue label type.
- **STBY:** Standby Red text and stroke on transparent. Reads "Stby" in English and "Prev" in Spanish, uppercased.
- **GO:** filled Go Green with white text. Reads "Go" or "Va".
- **Behavior:** each scene heading's mark starts at STBY and flips to GO the first time it enters the upper 70% of the viewport, crossfading over 0.35s. The hero is fixed as the cue in miniature: STBY beside the headline, GO beside the command bar. On phones the mark stands upright in the cue rail.
- **Q number:** a Graphite tabular label (Q1 to Q5) sits beside the mark on desktop and tablet.

### Command Bar (signature)
The install command as a line you can copy.
- **Shape:** a 3.75rem row (3.5rem on phones) with a 1.5px Prompt Ink stroke on Script Paper.
- **Content:** a Graphite Courier Prime "$" prompt, the command in Command type, and a Copy segment on the right behind a 1.5px Ink rule.
- **Copy segment:** Worklight Blue with white Button type, at least 6.5rem wide; hover Deep Worklight. After copying it turns Go Green and reads "Copied" for 1.8s, announced through a polite live region.
- **On blue:** the stroke and divider become Script Paper and the Copy segment becomes Prompt Ink (pure black on hover).

### Buttons
- **Shape:** square, a 1.5px stroke matching the fill, at least 3rem tall, 0 1.25rem padding (2.75rem tall and 0 1rem in the folded bar).
- **Primary (blue):** Worklight Blue fill with white Button text; hover Deep Worklight. The plan's "Get the command" on the landing and "Paste and Enter" in the app.
- **Paper (on blue):** Script Paper fill with Prompt Ink text; hover Lamp White. The Open the app button on the wing and top bar.
- **Outline:** Script Paper fill, 1.5px Prompt Ink stroke, Ink text; hover inverts to an Ink fill with Paper text. The app's Paste and Unpair buttons (Unpair is 2.75rem tall at 0.875rem).
- **Disabled:** Reserved Paper fill, Ruling Grey stroke, Control Grey text, not-allowed cursor.

### Segmented Control
- **Style:** a row of square segments inside one 1.5px Prompt Ink frame, divided by 1.5px Ink rules, each at least 3.25rem by 2.75rem, Archivo 600 at 0.875rem.
- **State:** the active segment fills Prompt Ink with Paper text; inactive segments are Paper with Ink text. Pressed state is exposed through aria-pressed.
- **On blue:** the app bar's language switch uses a 1.5px Worklight Hairline frame, 2.75rem square segments with Worklight Ink labels at 0.75rem 700, and fills the active segment white with blue text.

### Toggles
- **Style:** a full-width row button, 3rem tall, holding a 1rem square box, an Archivo 600 label at 0.875rem, and a small uppercase ON or OFF on the right.
- **Off:** Control Grey frame, an empty box with a Graphite stroke, a Graphite state word.
- **On:** the frame turns Prompt Ink, the box fills Worklight Blue, and the state word turns blue.

### Inputs / Fields
- **Style:** 3rem tall, 0 0.875rem padding, Script Paper fill, a 1.5px Control Grey frame at rest, Archivo at 1rem, placeholder in Graphite, an uppercase Label above.
- **Focus:** the frame turns Worklight Blue and a second 1.5px blue line is drawn 3px inside it, a doubled blue rule instead of a glow.

### Status Light (app)
The connection status as a cue light, drawn straight on the blue bar.
- **Style:** no chip or fill: a 0.75rem square light with a 2px stroke, then a white state word at 0.8125rem 600 with tabular figures, in a 2.75rem tall row.
- **States:** neutral is a hollow Worklight Ink square; connected fills the square Lit Go and names the transport and round-trip time; starting, connecting, offline, unpaired or waiting for a scan shows a hollow Lit Standby square; an error (disconnected, pairing rejected, needs HTTPS) fills the square Lit Standby. The word always names the state and truncates with an ellipsis rather than wrapping.

### Push-to-Whisper (signature, app)
The app's one large control, a square cue button.
- **Rest:** a full-width Worklight Blue block, clamp(13rem, 38dvh, 20rem) tall, with a white microphone icon above a Courier Prime label ("Hold to whisper"). Hover Deep Worklight. Its focus ring is Prompt Ink so it shows against blue.
- **Held:** turns Standby Red, scales to 98.5%, the label changes to "Release to send", a white outlined STBY cue mark (PREV in Spanish) appears in the top left corner, 1rem in, and a white level meter appears along the bottom (0.375rem tall, inset 1.5rem, on a 22% white track).
- **Sent:** on release the control returns to blue and a filled white GO cue mark (VA in Spanish) with blue letters shows in the same corner for 1.2s.
- **Disabled (not paired):** Reserved Paper with a 1.5px dashed Graphite stroke and a Graphite icon and label; no cue mark.
- **Behavior:** colors cross over 0.18s and the press scale over 0.12s. Text selection, callouts and touch gestures are suppressed so a long press never selects text.

### Host Card (app)
- **Paired:** the host name in Courier Prime 700 at 1.25rem, a Graphite subline, and an Outline Unpair button on the right.
- **Unpaired:** "Not paired", a one-line instruction, and the install command in a small box below it: a 1.5px Prompt Ink frame, 0.375rem 0.625rem padding, Courier Prime 700 at 1rem, selectable in one tap.

### Desktop Note (app, mouse-driven screens)
- **Style:** a block above the host section with a 1.5px Worklight Blue frame, 0.875rem 1rem padding, Ink text at 0.9375rem and 1.45, telling a desktop visitor to open the app on a phone. Shown only under (hover: hover) and (pointer: fine), so phones and tablets never see it.

### Transcript
- **Style:** a 1.5px Prompt Ink box, 1rem padding, at least 5.5rem tall, dictated text in Script type.
- **Empty:** the frame drops to Ruling Grey and the prompt switches to Body small in Graphite.
- **Raw text:** when cleanup changed the words, the original appears under a hairline in Archivo at 0.8125rem, Graphite.

### Navigation
- **Cue nav (landing wing):** an ordered list ruled with Worklight Hairlines; each link is a row of a Q number (0.6875rem 700) and the section name (Archivo 500, 0.9375rem) in Worklight Ink. Hover and the current section turn white, and the current section's Q number becomes a white block with blue text. The current section follows the scroll position and is exposed as aria-current.
- **Language switch:** EN and ES in Worklight Ink at 0.8125rem 600 with 0.06em tracking, each link a 2.75rem tall target at least 2rem wide; the current language is white with a 1.5px white underline. The footer repeats it with full language names. In the app bar the same choice is a segmented pair of 2.75rem square buttons.
- **Mobile:** below 1024px the cue nav is hidden and the top bar keeps the wordmark, the language switch and the Open the app button.

### Plan Card
- **Available:** Script Paper with a 1.5px Ink stroke and 1.75rem padding (1.375rem on phones), a Title name, a filled green status stamp, the price in large Courier Prime, square blue bullets and a primary button aligned left.
- **Planned:** Reserved Paper with a 1.5px dashed Graphite stroke, an outlined Graphite status stamp, a note in place of a price, hollow square bullets and Graphite text. No button.

### Measurement Bars
- **Style:** ruled rows of a label, a 0.875rem track framed by a Ruling Grey hairline on Paper, and a right-aligned Courier Prime value in tabular figures. Fills are square Graphite blocks scaled to the reading; the highlighted row (Mumb) has a blue fill, a blue value and an Ink 600 label. A gated reading shows no fill, the word "Gated" and its dB note below.

### Example Line (signature, landing)
- **Style:** a Script line under a hairline and a small uppercase caption, led by a blue prompt and ending in a square blue caret (0.6em by 1.15em) that blinks on a hard step every 1.1s.
- **Behavior:** it erases and types sample dictations at a speaking pace (about 34ms per letter, 70ms per space, a 2.6s hold). Under reduced motion it stays on the first example and does not type.

## Do's and Don'ts

### Do:
- **Do** let Worklight Blue fill whole regions (wing, bar, closing field, the push-to-whisper block) and keep it to a few marks on paper.
- **Do** set the spoken, typed, logged or measured line in Courier Prime 700 and everything that explains or operates in Archivo.
- **Do** rule structure with 1px hairlines, contain objects with 1.5px strokes, and close every ruled list with a bottom hairline.
- **Do** keep Standby Red and Go Green inside cue marks and live states, switch to Lit Standby and Lit Go on the blue field, and always pair them with a word.
- **Do** frame controls people press or type into with Control Grey at rest (3:1 on paper), and keep Ruling Grey for structure.
- **Do** mark planned or unavailable things with a 1.5px dashed Graphite stroke on Reserved Paper.
- **Do** size every touch target, including language links, at 2.75rem tall or more, and primary buttons, toggles and inputs at 3rem.
- **Do** use the 2px Worklight Blue focus ring offset 3px, switching to white on blue fields.
- **Do** use tabular figures for counted or compared numbers, and decimal commas in Spanish.

### Don't:
- **Don't** round any corner. Radius is zero everywhere and enforced globally.
- **Don't** add shadows, glows, blurs, gradients or a second inset layer; depth is only the paper sheet inset on blue.
- **Don't** return to the dark developer-tool look: a dark page, a glowing accent, a centred headline and a row of equal rounded cards.
- **Don't** use Standby Red or Go Green as decoration, section color or illustration.
- **Don't** communicate a state by color alone.
- **Don't** set explanatory prose, form labels or ordinary buttons in Courier Prime, and don't put an uppercase kicker above a headline.
- **Don't** use em dashes in any copy; the build uses periods, colons, commas and the middle dot.
- **Don't** introduce a second accent hue; the palette is one blue, two papers, ink, graphite, two rule greys and the cue pair with its lit variants.
