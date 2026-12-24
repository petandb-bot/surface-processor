# Surface Processor

Two ways to explore a photograph. **LATENT** develops faint differences in the source. **DECONSTRUCT** breaks the image into shifted fragments, colour fields and missing detail. All processing stays in the browser.

## Use

Open the GitHub Pages site or run `python3 -m http.server 8080` in this directory and visit http://localhost:8080. Requires WebGL. Use HTTPS for mobile sharing.

- Choose **Camera** / **Import**. Camera selection and HEIC decoding depend on your browser. JPEG and PNG are recommended.

Switch engines at any time. Both read from the same working photograph and share zoom and pan. Each engine retains its own settings and undo history for the current image. Drag when zoomed. **Full Image** shows the entire input.

Use the four-corner button beside **Full Image** to inspect the current view against black. Rotate the phone, pinch or double-tap to magnify, and drag to inspect details. Close with **×** or Escape. Viewing magnification never affects the crop, history or exported pixels.

## LATENT

Start in Density. **Development** at zero shows the source within the current crop. Increase it to change amplification and tonal response. At high values Density can partially reverse bright tones. Choose **Sample** and tap the preview to set a reference from the underlying image.

| Mode | What emerges | Sample sets |
| --- | --- | --- |
| Density | A narrow band of tones, initially around the median | Target brightness |
| Chromatic | Colour differences along a selected axis | Colour axis |
| Residue | Fine variations between two neighbourhood scales | Sensitivity from local contrast |
| Accumulation | Nearby tones collected along contours | Reference brightness |

**Randomize** samples a point inside the current crop and varies the development controls. **Reset** restores the current mode at 1×. Sampling uses a reduced copy up to 256 pixels on the long edge. Clipped and discarded information cannot be recovered.

## DECONSTRUCT

- Switch between **Lost Frame** (fragments), **Long Exposure** (light trails), **Last Detail** (resolution loss), **Distant Colour** (colour fields), **Missing Lines** (dropout) and **Rusted Steel** (corrosion). Simple mode starts and resets at 1× and keeps zoom and pan when switching. Long Exposure keeps the glass optics without automatic fractures. Each mode offers Zoom, four relevant controls and Original Mix.
- **Advanced** exposes all 17 presets, Surface, Treatment and five editing tabs. Switching views preserves the current edit. Selecting a preset in Advanced recalls its saved framing. Returning to Simple with an extra preset keeps it as Custom until you choose another mode. The nine original presets start with neutral Frame controls and zero **Image Response**. Increase it to concentrate corrosion in shadows and lift the emulsion along contours.
- Start with **Lost Frame** for a magnified fragment, **Long Exposure** for light trails, or **Broken Transmission** for discontinuous shifts. In **Frame**, zoom up to 12× and drag the picture to recompose. Pan X and Pan Y provide fine positioning. **Full Image** shows the full input for orientation. Export captures the processed framing at the selected output dimensions.
- **Block Offset** displaces fragments. **Motion Smear** accumulates adjacent colors. **Glow** spreads highlights. **Texture Noise** emphasizes local differences and grain. These controls also work with the nine original presets.
- **Randomize** keeps the framing, surface and treatment while varying the seed and the four mode-specific controls. **Reseed** changes only the seed. **Undo** restores up to 50 edits. **Reset** restores the selected preset, with the startup seed and, in Advanced, its saved framing. **Full Image** toggles comparison.
- Choose **Save**, select dimensions and format, then **Render image**. Download or use the native share sheet where supported. Save before closing the tab. Sessions are not persisted.

### Signal

![Six renders of the demo landscape](studies.webp)

From left to right, top to bottom — Lost Frame, Last Detail, White Spill, Distant Colour, Missing Lines and Afterimage. Each preset uses its own crop.

Each control starts at zero on the previous twelve presets. Try the following studies, or use Signal on your own crop.

| Preset | Control | Result |
| --- | --- | --- |
| Last Detail | Resolution Loss | Sampling breaks down at different rates across the picture. |
| White Spill | Highlight Spread | Bright regions wash colour into their surroundings. |
| Distant Colour | Colour Fields | Neighbouring tones merge into broad, stepped planes. |
| Missing Lines | Line Dropout | Fragments of other rows replace parts of the picture. |
| Afterimage | Edge Traces | Some outlines return at their original positions inside the crop. |

For a faint impression of the source, lower **Mix → Original Mix** before increasing **Signal → Edge Traces**. The first restores the whole photograph. The second brings back selected details after the image has broken down.

## Rendering

The original [p5.js 1.9.4 version](https://github.com/petandb-bot/surface-processor/tree/53c16287c0e91b9d20ce7cd1ddd9ddc8d3d0900b) is preserved in history. The current version uses WebGL 1 directly to retain the GLSL calculations. The preview uses a 768 px long edge during adjustment and up to 1440 px at rest. Export renders again from the working texture. Grain and relief depend on output resolution. Upscaling does not recover camera detail.

Working images and exports are limited to about 13 MP, 6000 px per side and the device's GPU limits. Very large originals may still exceed browser memory during decoding. Use smaller files on memory-constrained devices. Output is opaque.

- `latent.js` samples the source and implements the four development modes.
- `shader.js` contains the original shading model and optional image-dependent masks.
- `settings.js` maps the legacy preset arrays to uniforms.
- `renderer.js` manages a single context and texture.
- `app.js` handles controls, image decoding and output.

## Regression check

With Python, Playwright and its Chromium browser installed, run `python tests/smoke.py`. The check generates its inputs locally and covers shared framing, undo, a failed import, a resized image, PNG export and image replacement. On a phone, also test camera capture, orientation, large images and native sharing.
