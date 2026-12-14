const GlyphRenderer = (() => {
	let nextFamilyId = 0;

	function readMetrics(font) {
		const {head, hhea, os2} = font.tables;
		const unitsPerEm = font.unitsPerEm;
		// Reserve room for both the declared metrics and the font's outline bounds.
		// Line gaps are extra spacing between lines.
		const ascent = Math.max(head?.yMax || 0, hhea?.ascender || 0,
			os2?.sTypoAscender || 0, os2?.usWinAscent || 0);
		const descent = Math.max(-(head?.yMin || 0), -(hhea?.descender || 0),
			-(os2?.sTypoDescender || 0), os2?.usWinDescent || 0);
		return Object.freeze({ascent: ascent || unitsPerEm, descent, unitsPerEm});
	}

	function getLayout(metrics, height, clipTop, clipBottom) {
		const scale = (height + clipTop + clipBottom) / (metrics.ascent + metrics.descent);
		const ascent = metrics.ascent * scale;
		return Object.freeze({
			fontSize: metrics.unitsPerEm * scale,
			ascent,
			descent: metrics.descent * scale,
			baseline: ascent - clipTop,
			height,
			clipped: clipTop > 0 || clipBottom > 0,
		});
	}

	function readFont(buffer) {
		const font = opentype.parse(buffer);
		const metrics = readMetrics(font);
		const codePoints = [];
		for (let i = 0; i < font.glyphs.length; i++) {
			const unicode = font.glyphs.get(i).unicode;
			if (unicode) codePoints.push(unicode);
		}
		codePoints.sort((a, b) => a - b);
		return {metrics, codePoints: Object.freeze(codePoints)};
	}

	// Load an ArrayBuffer and register its font for the lifetime of the renderer.
	async function load(buffer) {
		const {metrics, codePoints} = readFont(buffer);

		const canvas = document.createElement("canvas");
		const context = canvas.getContext("2d");
		if (!context) throw new Error("Could not create a glyph rendering context");

		const face = new FontFace(`PaxImportedFont${nextFamilyId++}`, buffer);
		await face.load();
		document.fonts.add(face);
		let disposed = false;

		// Return a whole-pixel advance and row-major coverage values in [0, 1].
		function render(text, layout, {width, height, originX, originY, bpp}) {
			if (disposed) throw new Error("The glyph renderer has been disposed");
			if (canvas.width !== width) canvas.width = width;
			if (canvas.height !== height) canvas.height = height;

			context.clearRect(0, 0, width, height);
			context.font = `${layout.fontSize}px ${face.family}`;
			context.textAlign = "left";
			context.textBaseline = "alphabetic";
			context.fillStyle = "black";

			if (layout.clipped) {
				context.save();
				try {
					context.beginPath();
					context.rect(0, originY, width, layout.height);
					context.clip();
					context.fillText(text, originX, layout.baseline + originY);
				} finally {
					context.restore();
				}
			} else {
				context.fillText(text, originX, layout.baseline + originY);
			}

			const advanceWidth = Math.ceil(context.measureText(text).width);
			const rgba = context.getImageData(0, 0, width, height).data;
			const resolution = (1 << bpp) - 1;
			const pixels = new Float64Array(width * height);
			for (let i = 0; i < pixels.length; i++) {
				const coverage = rgba[i * 4 + 3] / 255;
				pixels[i] = Math.round(coverage * resolution) / resolution;
			}
			return {advanceWidth, pixels};
		}

		function dispose() {
			if (disposed) return;
			disposed = true;
			document.fonts.delete(face);
		}

		return Object.freeze({metrics, codePoints, render, dispose});
	}

	return Object.freeze({load, getLayout, readFont});
})();
