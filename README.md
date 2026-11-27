# Skywatch — Weather Dashboard

An original rebuild (all code written from scratch) of a weather dashboard
with a rain radar, inspired by a Code & Chill Facebook reel titled
"Weather Dashboard Rain Radar". No source code from the original was copied
— the layout, data and implementation are all original.

## Honest caveat

Only the reel's title was visible: Facebook's login wall blocked watching the
video itself, so this is a faithful interpretation of the dashboard type
(a weather dashboard with a rain radar) in a clean modern house style, not a
frame-by-frame copy of the video. All weather values are invented demo data,
clearly labelled with a "Demo data" badge, and the radar is a simulated
visualization, not live radar data.

## What it is

A dark blue/sky themed dashboard with glassy cards: current conditions for a
city, a 7-day forecast, an hourly strip, an animated rain radar, and a
severe-weather alerts list — bilingual EN/AR with RTL layout.

## Features

- **Header** — time-of-day greeting, today's date, EN/AR language toggle,
  "Demo data" badge, and a °C / °F toggle.
- **City switcher** — Cairo, London, Dubai, New York and Tokyo, each with
  different demo weather. Switching city updates everything: current
  conditions, forecast, hourly strip, radar intensity and alerts.
- **Current conditions** — temperature, condition, feels-like, humidity,
  wind speed, UV index (with a Low/Moderate/High/Very high label) and
  pressure, plus rain chance.
- **7-day forecast** — day, condition icon, high/low temperatures and rain
  chance for each day.
- **Hourly strip** — the next 12 hours with temperature, condition icon and
  rain chance, horizontally scrollable.
- **Rain radar** — an animated canvas visualization: concentric rings, a
  sweeping radar line and drifting rain cells (green = light, yellow =
  moderate, red = heavy). It has a play/pause control and a time slider
  stepping through 6 frames covering the last 3 hours (30 minutes per
  frame); moving the slider pauses the animation. Labelled as a demo
  visualization.
- **Severe-weather alerts** — e.g. a heavy rain warning for London and a
  thunderstorm watch for Tokyo, each with a severity badge (High / Medium /
  Low). Dismissing an alert removes it and shows a toast; dismissed alerts
  stay dismissed across reloads. Cairo and New York have no active alerts.
- **Units toggle** — °C / °F converts every temperature shown (current,
  feels-like, forecast highs/lows, hourly), persisted.
- **Persistence** — city, units and dismissed alerts are saved in
  localStorage under `weather-state-v1`; language under `weather-lang`.
- **Reset demo data** — restores the default city (London), °C and all
  alerts.

## Tech

React 19 + TypeScript + Vite + Tailwind CSS v4, @phosphor-icons/react,
Manrope font. No literal `{{...}}` placeholders anywhere in the UI — all
values are real demo numbers.

## Run

```bash
npm run build   # tsc + vite build
npm run dev     # local dev server
```
