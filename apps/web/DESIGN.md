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

<!-- impeccable:design-map -->
Name: Mumb
Colors: primary: blue #2340c4; secondary: stby #c9361d; neutral: paper #fbfbf8; primary: blue-deep #1a3199; primary: blue-ink #d4dcff; primary: blue-rule rgba(212, 220, 255, 0.32) (+9 more in the sidecar)
Fonts: Courier Prime (display, headline, title, command, script); Archivo (lede, body, body-sm, button, label, label-cue)
Spacing: control-gap 0.625rem, stack 1rem, app-section 1.125rem, row 1.5rem, row-loose 1.75rem, block 3rem, scene 6rem, gutter 2.75rem, margin-w 8rem, wing-w 17.5rem
Radius: none 0px
North Star: "The Prompt Book Under Worklight"
Rules:
- The Worklight Rule. Blue is a field, never a glow.
- The Cue Light Rule. Standby Red and Go Green appear only inside square cue marks and live states (connection, recording, copied, available).
- The Named State Rule. Color never carries state alone.
- The Control Frame Rule. Anything people press or type into is framed at 3:1 or better against its ground: Control Grey at rest, Prompt Ink when on or active, Worklight Blue on focus.
- The Script Line Rule. Courier Prime sets only the line: what is said, typed, dictated, logged or measured (headlines, the command, transcripts, example dictation, the log, prices, dB values, the wordmark).
- The Caps Are Cues Rule. Uppercase is reserved for small Archivo 700 labels (0.6875 to 0.8125rem, 0.06 to 0.08em tracking) that name a cue, a status, a term or a field.
- (+4 more)
Don't:
- Don't round any corner.
- Don't add shadows, glows, blurs, gradients or a second inset layer; depth is only the paper sheet inset on blue.
- Don't return to the dark developer-tool look: a dark page, a glowing accent, a centred headline and a row of equal rounded cards.
- Don't use Standby Red or Go Green as decoration, section color or illustration.
- Don't communicate a state by color alone.
- Don't set explanatory prose, form labels or ordinary buttons in Courier Prime, and don't put an uppercase kicker above a headline.
- Don't use em dashes in any copy; the build uses periods, colons, commas and the middle dot.
- Don't introduce a second accent hue; the palette is one blue, two papers, ink, graphite, two rule greys and the cue pair with its lit variants.
Full: .impeccable/design-full.md (read a section when you need its detail)
