"""Build the classic-script bundle from the pinned npm release tarball."""

import base64
from pathlib import Path
import sys
import tarfile


with tarfile.open(sys.argv[1]) as package:
    def read(name):
        return package.extractfile(f"package/dist/{name}").read()

    offsets = read("offsets.mjs").decode().replace("export default ", "const OFFSETS = ", 1)
    glue = read("freetype.mjs").decode().replace("import.meta.url", "scriptUrl")
    glue = glue.replace("export default Module;", "")
    wrapper = read("index.mjs").decode()
    wrapper = wrapper.replace('import OFFSETS from "./offsets.mjs";', "")
    wrapper = wrapper.replace('let _factory; // 缓存动态 import', "")
    wrapper = wrapper.replace(
        '  if (!_factory) _factory = (await import("./freetype.mjs")).default;\n', ""
    )
    wrapper = wrapper.replace("await _factory({", "await Module({")
    wrapper = wrapper.replace("export default async function ", "async function ").replace("export ", "")
    payload = base64.b64encode(read("freetype.wasm")).decode()

bundle = f"""// Generated from @zkl2333/freetype-wasm 2.14.3 by scripts/bundle-freetype.py.
const BundledFreeType = (() => {{
const scriptUrl = document.currentScript.src;
{offsets}
{glue}
{wrapper}
return Object.freeze({{
  FT,
  init: () => initFreeType({{wasmBinary: Uint8Array.from(atob("{payload}"), character => character.charCodeAt(0))}}),
}});
}})();
"""
root = Path(__file__).resolve().parents[1]
(root / "vendor/freetype/freetype-bundle.js").write_text(bundle, encoding="utf-8")
