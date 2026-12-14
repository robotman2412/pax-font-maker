# PAX font maker
A simple font conversion and creation tool for PAX GFX.

Open `index.html` directly or serve this directory over HTTP.
Select **FreeType (hinted)** under **Font renderer** before importing a font
to use monochrome rendering at 1 BPP and grayscale rendering at higher bit
depths. Both modes use whole-pixel placement.

The bundled WebAssembly build is from
[`@zkl2333/freetype-wasm` 2.14.3](https://www.npmjs.com/package/@zkl2333/freetype-wasm/v/2.14.3).
Portions of this software are copyright © The FreeType Project
(www.freetype.org). All rights reserved. Third-party licenses are in
[`vendor/freetype`](vendor/freetype).
To regenerate the classic-script bundle, pass the release tarball to
`python3 scripts/bundle-freetype.py`.

# See also
https://github.com/robotman2412/pax-graphics
