# Cinesinema: Design Direction

## Direction & Seed
- **Direction:** Loud and flat (`loud-flat-poster`, seed `567310676`)
- **Idea Sentence:** On this page, the physical geometry of Indonesian cinema auditoriums (XXI Deluxe, XXI IMAX, CGV Starium, Cinepolis Macro XE) becomes a live architectural 3D maquette that opens centered during load, glides to the right half of the brutalist hero from an elevated top-down angle, and drops into any seat's first-person eye-level view on click.
- **One Live Thing:** Interactive 3D cinema studio preview right in the hero (switch studios, click seats from above, dive into eye-level POV) plus live row-to-ergonomics slider calculator.

## Palette Adaptation (Cinema Material Subject Mapping)
Keeping the `loud-flat-poster` flat colour-mass proportions (1 ground, 1 ink, 1 primary accent, and edge-to-edge solid section fields) mapped to authentic Indonesian cinema materials:
- `--bg`: `#0b0a0d` (Matte obsidian projection room ground)
- `--surface`: `#151319` (Dark auditorium acoustic panel surface)
- `--surface-2`: `#1f1c25` (Elevated control surface)
- `--ink`: `#f3f1ec` (Ticket-stock bone white ink)
- `--muted`: `#b5b0be` (High-contrast secondary text on dark)
- `--accent`: `#e5a93c` (XXI warm brass / amber cinema gold)
- `--accent-ink`: `#0b0a0d` (High-contrast black ink on brass)
- `--field-paper`: `#f3f1ec` (`--field-paper-ink: #0b0a0d`)
- `--field-red`: `#d93829` (`--field-red-ink: #f3f1ec`), cinema velvet signal red
- `--field-gold`: `#e5a93c` (`--field-gold-ink: #0b0a0d`)

## Typography
- **Display:** `Red Hat Display` (weight `900`, tracking `-0.035em`, leading `0.88`, uppercase)
- **Body & UI:** `Red Hat Text` (weights `400`, `500`, `700`, leading `1.5`, tabular numerals for all telemetry/prices)
- Square corners (`0px`) on brutalist landing sections and controls; no gradients, no glassmorphism, no resting drop shadows, no eyebrow chips, no index numbers (`01/02/03`).

## Liveliness Dials
- `ENERGY: 3` (Bold flat colour-flooded poster sections, oversized brutalist type)
- `RHYTHM: 3` (Asymmetric hero split, overlapping object-in-front-of-type showcase, proportional stage bar, full-height slider calculator, open-dialog CTA)
- `MOTION: 3` (Centered 3D studio preloader gliding to hero right, masked line-reveal headline, elevated top-down to eye-level 3D camera swoop, animated widescreen cinema projection)
