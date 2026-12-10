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

<!-- impeccable:design-map -->
Name: Mumb
Colors: primary: text #1a1a1a; secondary: ok #15803d; tertiary: rec #dc2626; neutral: bg #fafafa; primary: primary #1a1a1a; primary: primary-hover #383838; primary: on-primary #fafafa (+23 more in the sidecar)
Fonts: OpenMono (display, headline, price, wordmark, ptt, title, subtitle, command, lede, body, small, meta, label)
Spacing: hairline 1px, xs 0.5rem, sm 0.75rem, md 1rem, lg 1.5rem, xl 3rem, scene 6rem, app-section 1.125rem, touch 2.75rem, control 3rem, wing 17.5rem, cue-margin 8rem, gutter 2.75rem
Radius: none 0px
North Star: "The Prompt Book"
Rules:
- The Live Wire Rule. Hue carries two facts and nothing else: green while the computer is connected, red while the microphone is recording.
- The Mirror Rule. Every colour token exists twice, and both values are declared in three places: the `:root` block, the `prefers-color-scheme: dark` block for `:root:not([data-theme="light"])`, and `:root[data-theme="dark"]`.
- The Inversion Rule. Selection, the current nav chip, a selected segment, the GO mark, outline-button hover and the Copied state all invert the same pair: Ink and Paper trade places.
- The Regular Headline Rule. Headlines stay at weight 400 with tight negative tracking (-0.035em to -0.04em).
- The Sentence Line Rule. A heading of two sentences sets each sentence on its own block line, balanced.
- The Two Cuts Rule. Only OpenMono 400 and 700 ship.
- (+8 more)
Don't:
- Don't round a corner anywhere: no pills, no rounded cards, no rounded focus rings.
- Don't add shadows, glows, blur or gradients.
- Don't introduce a brand hue or accent; the owner replaced the cobalt blue palette with monochrome.
- Don't use green for anything but connected or red for anything but recording: not for success, errors, warnings or emphasis.
- Don't bring back Courier Prime, Archivo or any second family, and don't request weights OpenMono does not ship.
- Don't build the dark developer-tool landing with a glowing accent, a centred headline and a row of equal cards.
- Don't use em dashes in copy or interface strings; use a full stop, a colon, or a middle dot ("Connected · LAN").
- Don't present a planned item as available: planned things use the dashed Desk treatment, outlined bullets, and no price.
- Don't use colour as the only signal of a state.
Map: public/fonts/OpenMono-OFL.txt
Full: .impeccable/design-full.md (read a section when you need its detail)
