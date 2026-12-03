# Cinesinema: Design Direction

## Direction
- **Direction:** Apple Cinema Minimalism (`apple-cinema-minimal`)
- **Idea Sentence:** An OLED-black cinema auditorium interface inspired by Apple product craft where sculpted crimson velvet 3D seats catch real screen light in first-person POV, paired with a curved amphitheater dot seat map and a single frosted glass telemetry sheet.
- **One Live Thing:** Real-time 3D WebGL auditorium with sculpted `MeshPhysicalMaterial` velvet seats, dynamic screen bounce lighting, curved amphitheater seat picker, and live first-person seat POV telemetry.

## Palette (Capped: 3 Core Neutrals + 1 Accent)
- `--bg`: `#050507` (OLED projection room ground)
- `--surface`: `#111115` (Matte elevated card surface)
- `--surface-2`: `#1a1a20` (Interactive pill / control surface)
- `--ink`: `#f5f5f7` (Crisp Apple white primary ink)
- `--muted`: `#98989f` (Restrained secondary label ink)
- `--accent`: `#f5c45e` (Warm cinema gold, reserved for active seat selection, sweet-spot signal, and primary accent telemetry)
- `--seat-velvet`: `#8b141c` (Physical 3D cinema velvet material)
- `--seat-premium`: `#3a486e` (Muted slate indigo for VIP/premium seat dots)
- `--field-light`: `#f5f5f7` (Alabaster showcase contrast band on landing page)

## Guardrails (Antislop Dose Caps)
- **Glassmorphism (R-10):** Maximum 2 elements (POV floating top pill and POV frosted bottom sheet). All other cards stay solid matte surfaces with `1px` hairline borders.
- **Glow (R-13):** Maximum 2 focal elements (curved `SCREEN` light arc and active gold selected seat dot halo). Everything else stays matte.
- **Radius scale (R-11):** `14px` inputs/chips, `24px–28px` cards/stage/sheet, `999px` pills for primary CTAs and circular icon controls.
- **Typography:** `-apple-system, BlinkMacSystemFont, "SF Pro Display", "Inter", system-ui, sans-serif` with tight display tracking (`-0.035em`) and `tabular-nums` for all telemetry and prices.
