const FreeTypeRenderer = (() => {
	let enginePromise;

	function getEngine() {
		if (!enginePromise) {
			enginePromise = BundledFreeType.init()
				.then(engine => ({engine, FT: BundledFreeType.FT}))
				.catch(error => {
					enginePromise = undefined;
					throw error;
				});
		}
		return enginePromise;
	}

	async function load(buffer, {hinting = "native"} = {}) {
		const {metrics, codePoints} = GlyphRenderer.readFont(buffer);
		const {engine, FT} = await getEngine();
		const hintingFlags = hinting === "auto" ? FT.LOAD_FORCE_AUTOHINT : 0;
		const face = engine.newFace(buffer);
		let disposed = false;
		let currentSize;

		function render(text, layout, {width, height, originX, originY, bpp}) {
			if (disposed) throw new Error("The glyph renderer has been disposed");

			// FreeType accepts character sizes in 1/64 px at 72 DPI.
			const size = Math.max(64, Math.round(layout.fontSize * 64));
			if (size !== currentSize) {
				face.setCharSize(0, size, 72, 72);
				currentSize = size;
			}

			const glyph = face.loadGlyph({
				char: text.codePointAt(0),
				flags: FT.LOAD_NO_BITMAP | hintingFlags |
					(bpp === 1 ? FT.LOAD_TARGET_MONO : FT.LOAD_TARGET_NORMAL),
				renderMode: bpp === 1 ? FT.RENDER_MODE_MONO : FT.RENDER_MODE_NORMAL,
			});
			const advanceWidth = Math.ceil(glyph.advance.x / 64);
			const pixels = new Float64Array(width * height);
			if (!glyph.width || !glyph.rows) return {advanceWidth, pixels};

			const mono = glyph.pixelMode === FT.PIXEL_MODE_MONO;
			if (!mono && glyph.pixelMode !== FT.PIXEL_MODE_GRAY) {
				throw new Error(`Unexpected FreeType pixel mode ${glyph.pixelMode}`);
			}

			const left = Math.round(originX) + glyph.bitmapLeft;
			const top = Math.round(originY + layout.baseline) - glyph.bitmapTop;
			const firstRow = Math.max(top, 0, layout.clipped ? Math.ceil(originY) : 0);
			const endRow = Math.min(top + glyph.rows, height,
				layout.clipped ? Math.ceil(originY + layout.height) : height);
			const firstColumn = Math.max(left, 0);
			const endColumn = Math.min(left + glyph.width, width);
			const stride = Math.abs(glyph.pitch);
			const resolution = (1 << bpp) - 1;

			for (let y = firstRow; y < endRow; y++) {
				const row = y - top;
				const offset = (glyph.pitch < 0 ? glyph.rows - 1 - row : row) * stride;
				for (let x = firstColumn; x < endColumn; x++) {
					const column = x - left;
					const coverage = mono
						? (glyph.buffer[offset + (column >> 3)] >> (7 - (column & 7))) & 1
						: glyph.buffer[offset + column] / (glyph.numGrays - 1);
					pixels[y * width + x] = Math.round(coverage * resolution) / resolution;
				}
			}
			return {advanceWidth, pixels};
		}

		function dispose() {
			if (disposed) return;
			disposed = true;
			face.destroy();
		}

		return Object.freeze({metrics, codePoints, render, dispose});
	}

	return Object.freeze({load});
})();
