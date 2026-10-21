"""Met à jour (ou vérifie avec --check) les empreintes SRI des feuilles de style et scripts dans les pages HTML."""
import base64
import hashlib
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
LINK = re.compile(r'((?:<link rel="stylesheet" href|<script src)=")([^"]+)(" integrity=")([^"]*)(")')


def sri(path):
    return "sha384-" + base64.b64encode(hashlib.sha384(path.read_bytes()).digest()).decode()


check, stale = "--check" in sys.argv, []
for page in sorted(ROOT.rglob("*.html")):
    src = page.read_text(encoding="utf-8")

    def fix(m):
        href = m[2]
        target = ROOT / href.lstrip("/") if href.startswith("/") else (page.parent / href).resolve()
        digest = sri(target)
        if digest != m[4]:
            stale.append(f"{page.relative_to(ROOT)} → {href}")
        return m[1] + href + m[3] + digest + m[5]

    out = LINK.sub(fix, src)
    if not check and out != src:
        page.write_text(out, encoding="utf-8")

if stale:
    print(("Empreintes SRI obsolètes :\n  " if check else "Empreintes SRI mises à jour :\n  ") + "\n  ".join(stale))
    sys.exit(1 if check else 0)
print("Empreintes SRI à jour.")
