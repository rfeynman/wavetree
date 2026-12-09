#!/usr/bin/env python3
"""
Bundles WaveTree's modular source files (index.html, css/style.css, js/*.js)
into a single self-contained local-preview.html that can be opened directly
via double-click (file://) without needing a web server, without touching
GitHub or Cloudflare.
"""

import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent
MODULE_ORDER = [
    "species",
    "scene",
    "tree",
    "leaves",
    "dog",
    "kick",
    "gesture",
    "ui",
    "main",
]


def transform_module(name: str, source: str) -> str:
    exports = []

    def replace_import(match: re.Match) -> str:
        symbols = match.group(1).strip()
        dep = pathlib.Path(match.group(2)).stem
        return f"const {{ {symbols} }} = __wavetree_modules.{dep};"

    def replace_export(match: re.Match) -> str:
        kind = match.group(1)
        ident = match.group(2)
        exports.append(ident)
        return f"{kind} {ident}"

    code = re.sub(
        r"^import\s*\{\s*([^}]+)\s*\}\s*from\s*['\"]([^'\"]+)['\"];?\s*$",
        replace_import,
        source,
        flags=re.MULTILINE,
    )
    code = re.sub(
        r"^export\s+(const|let|var|function|class)\s+([A-Za-z0-9_$]+)",
        replace_export,
        code,
        flags=re.MULTILINE,
    )

    ret_stmt = (
        f"  return {{ {', '.join(exports)} }};\n" if exports else "  return {};\n"
    )
    return (
        f"// --- Module: js/{name}.js ---\n"
        f"__wavetree_modules.{name} = (() => {{\n"
        f"{code}\n"
        f"{ret_stmt}"
        f"}})();\n"
    )


def build() -> pathlib.Path:
    html = (ROOT / "index.html").read_text("utf-8")
    css = (ROOT / "css" / "style.css").read_text("utf-8")

    bundled_parts = [
        "(function () {\n'use strict';\nconst __wavetree_modules = {};\n"
    ]
    for mod in MODULE_ORDER:
        js_src = (ROOT / "js" / f"{mod}.js").read_text("utf-8")
        bundled_parts.append(transform_module(mod, js_src))
    bundled_parts.append("})();\n")
    bundled_js = "\n".join(bundled_parts)

    # Inline CSS and replace <script type="module" src="./js/main.js"></script>
    html = re.sub(
        r'<link\s+rel="manifest"\s+href="\.\/manifest\.json"\s*\/?>\s*',
        "",
        html,
    )
    html = re.sub(
        r'<link\s+rel="stylesheet"\s+href="\.\/css\/style\.css"\s*\/?>',
        lambda _: f"<style>\n{css}\n</style>",
        html,
    )
    html = re.sub(
        r'<script\s+type="module"\s+src="\.\/js\/main\.js"\s*><\/script>',
        lambda _: f"<script>\n{bundled_js}\n</script>",
        html,
    )
    html = html.replace(
        "<title>WaveTree</title>",
        "<title>WaveTree (Local Preview)</title>",
    )

    out_path = ROOT / "local-preview.html"
    out_path.write_text(html, "utf-8")
    return out_path


if __name__ == "__main__":
    out = build()
    print(f"Built standalone local preview: {out} ({out.stat().st_size:,} bytes)")
