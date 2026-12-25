---
name: "Obsidian Calculator"
description: "Minimalist Obsidian Dark mobile calculator design system inspired by Apple iOS precision and tactile hardware."
---

## Overview

Obsidian Calculator is a sleek, minimalist utility design system built for Android and iOS. It pairs a deep obsidian-black canvas with subtle tonal zinc surfaces, crisp hairline borders, and a vibrant amber-orange accent reserved strictly for primary arithmetic operators and the equals action. Every element is engineered for instant numerical legibility, generous touch targets, and distraction-free focus.

## Colors

The palette anchors on `#09090B` Obsidian Black for the app background and calculation display area, layered with `#18181B` number keys and `#27272A` function keys. `#FF9F0A` Vibrant Amber Orange highlights primary operators and the equals button with crisp `#FFFFFF` bold labels.

```yaml
colors:
  obsidian-black: "#09090B"
  display-border: "#1F1F23"
  number-surface: "#18181B"
  number-border: "#27272A"
  function-surface: "#27272A"
  amber-orange: "#FF9F0A"
  pure-white: "#FFFFFF"
  primary-text: "#FAFAFA"
  muted-text: "#A1A1AA"
  dark:
    background: "#09090B"
    on-background: "#FAFAFA"
    surface: "#18181B"
    on-surface: "#FAFAFA"
    surface-variant: "#27272A"
    on-surface-variant: "#FAFAFA"
    outline: "#27272A"
    outline-variant: "#1F1F23"
```

## Typography

Clean geometric sans-serif typography using **Inter** with `tabular-nums` enabled on all numerical readouts and keypad labels to guarantee strict vertical alignment across multi-digit calculations. **Source Code Pro** is available for technical monospace annotations.

```yaml
typography:
  display-lg:
    fontFamily: "Inter"
    fontSize: 56px
    fontWeight: 700
    lineHeight: 64px
    letterSpacing: -1.5px
    fontFeature: "\"tnum\" 1"
  keypad-label:
    fontFamily: "Inter"
    fontSize: 24px
    fontWeight: 500
    lineHeight: 28px
    letterSpacing: -0.25px
    fontFeature: "\"tnum\" 1"
  expression-md:
    fontFamily: "Inter"
    fontSize: 20px
    fontWeight: 400
    lineHeight: 28px
    letterSpacing: 0px
    fontFeature: "\"tnum\" 1"
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  label-sm:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.25px
    fontFeature: "\"tnum\" 1"
```

## Layout & Spacing

A single-column mobile layout divided cleanly into a compact top header bar, an upper 35% right-aligned calculation display area, and a lower 65% 4-column by 5-row interactive keypad grid. A strict `4px` base grid drives `12px` uniform keypad spacing and `16px`–`20px` outer screen margins.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-grid: 12px
  gutter-md: 16px
  page-margin: 20px
  gutter-lg: 24px
```

## Elevation & Depth

Hierarchy relies on tonal surface stepping (`#09090B` → `#18181B` → `#27272A`) and low-contrast hairline borders (`#1F1F23` beneath the display, `#27272A` around number keys) rather than drop shadows. Interactive keypad buttons provide subtle pressed-state scale and brightness feedback on touch.

## Shapes

Soft squircle buttons with a `24px` border radius establish a modern tactile hardware feel across the keypad, paired with full-pill (`9999px`) segmented controls and history badges in the header and display area.

```yaml
rounded:
  sm: 8px
  DEFAULT: 12px
  md: 16px
  squircle: 24px
  full: 9999px
```

## Motion & Micro-interaction

Interactions are immediate and crisp. Keypad presses respond within `100ms` using `transform` scale (`0.95`) and subtle surface luminance shifts, while mode switches and cursor blinks stay understated and respect `prefers-reduced-motion`.

```yaml
motion:
  key-press:
    duration: 100ms
    delay: 0ms
    timingFunction: ease-out
  mode-switch:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

Concise, scannable utility copy in Title Case for mode toggles (`Standard`, `Scientific`) and clear numeric formatting with comma thousand separators and two-decimal precision where appropriate (`15,207.50`, `Last: 4,320.00`). No decorative jargon or verbose labels.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
