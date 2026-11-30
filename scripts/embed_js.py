#!/usr/bin/env python3
"""Writes WebItemPageScript.java from item-numbers.js.

The extension has no assets, so the script that runs in the app's web views is kept as a Java
string. Edit the .js file, then run this from the repository root:

    python3 scripts/embed_js.py
"""

from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "extensions/homedepot/src/main/js/item-numbers.js"
TARGET = ROOT / "extensions/homedepot/src/main/java/hdgenie/extension/homedepot/WebItemPageScript.java"


def main() -> None:
    lines = []
    for line in SOURCE.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        # Only whole-line comments are dropped, so "//" inside a string or URL is safe.
        if line and not line.startswith("//"):
            lines.append(line)

    literals = []
    for line in lines:
        escaped = line.replace("\\", "\\\\").replace('"', '\\"')
        literals.append(f'            + "{escaped}\\n"')

    TARGET.write_text(
        "package hdgenie.extension.homedepot;\n"
        "\n"
        "/** Generated from src/main/js/item-numbers.js by scripts/embed_js.py. Do not edit. */\n"
        "final class WebItemPageScript {\n"
        '    static final String SCRIPT = ""\n'
        + "\n".join(literals)
        + ";\n"
        "\n"
        "    private WebItemPageScript() {\n"
        "    }\n"
        "}\n",
        encoding="utf-8",
    )
    print(f"Wrote {TARGET.relative_to(ROOT)} ({len(lines)} lines)")


if __name__ == "__main__":
    main()
