# Surface Processor

A photographic surface lab for the browser. Combine five substrates with nine processes, from brushed metal to emulsion lift. No build step, external libraries, uploads or analytics.

## Use

Open the GitHub Pages site or run `python3 -m http.server 8080` in this directory and visit http://localhost:8080. Requires WebGL. Use HTTPS for mobile sharing.

- Try the generated landscape or choose **Camera** / **Import**. Camera selection and HEIC decoding depend on your browser. JPEG and PNG are recommended.
- Choose a preset, then adjust Material and Process independently. **Reaction** at zero preserves the original shader path. Increase it to concentrate corrosion in shadows and lift the emulsion along contours.
- **Shuffle** changes the surface seed. **Undo** restores up to 50 edits. **Reset** restores the selected preset and startup seed. **Original** toggles comparison.
- Choose **Save**, select dimensions and format, then **Render image**. Download or use the native share sheet where supported. Save before closing the tab. Sessions are not persisted.

## Rendering

The original [p5.js 1.9.4 version](https://github.com/petandb-bot/surface-processor/tree/53c16287c0e91b9d20ce7cd1ddd9ddc8d3d0900b) is preserved in history. The current version uses WebGL 1 directly to retain the GLSL calculations. The preview uses a 768 px long edge during adjustment and up to 1440 px at rest. Export renders again from the working texture. Grain and relief depend on output resolution. Upscaling does not recover camera detail.

Working images and exports are limited to about 13 MP, 6000 px per side and the device's GPU limits. Very large originals may still exceed browser memory during decoding. Use smaller files on memory-constrained devices. Output is opaque.

- `shader.js` contains the original shading model and optional image-dependent masks.
- `settings.js` maps the legacy preset arrays to uniforms.
- `renderer.js` manages a single context and texture.
- `app.js` handles controls, image decoding and output.
