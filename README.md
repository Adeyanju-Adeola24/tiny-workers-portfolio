# Tiny Workers Portfolio

A portfolio site that **builds itself** — a crew of tiny pixel workers cranes the
headline into place, carries in every project, paints the colours, welds the
buttons and clocks out.

Plain HTML, CSS and JavaScript. **No frameworks, no build step, no assets** —
every sprite, spark, crane and sound effect is generated in code at runtime.

## The build

| Time | What happens |
|---|---|
| 0–3s | The crew marches in, the tower crane rolls across the site |
| 3–5s | The headline is lowered on a cable and lands with a clank |
| 5–8s | Nav is screwed on, the site pass is issued, the welder fixes the CTAs |
| 8–16s | Carriers walk in and deliver every project card |
| 16–20s | The electrician wires up the stack, chip by chip |
| 19–24s | The painter rolls across and brings the colour back |
| 24–27s | Camera moves to contact — the last buttons get welded |
| 27–29s | Final coat, camera returns to the top |
| 29–32s | Time cards, clock-out, confetti, **SITE COMPLETE** |

## Run it

Open `index.html` in a browser — that's it. Or:

```bash
python3 -m http.server 8099
```

### URL flags

| Flag | Effect |
|---|---|
| `?auto=1` | skip the intro and start the build immediately |
| `?t=18` | jump straight to a moment in the build (useful for debugging) |

### Controls

- **SKIP** or `Esc` — jump to the finished site
- **🔊** — toggle sound
- `R` — replay the build

## How it works

- `index.html` — structure, content, the site itself
- `style.css` — styling, including the blueprint → painted transition
- `script.js` — the crew: timeline, canvas sprites, particles, Web Audio synth

Sound is synthesised with the Web Audio API (clanks, ratchets, paint swishes,
welding zaps, the final chime). No audio files.

## Accessibility

- `prefers-reduced-motion` skips the animation and shows the finished site
- Real links and text underneath the whole animation
- Keyboard accessible once the build completes
