"""Build a standalone application and its exact, self-contained source distribution."""
import json
from pathlib import Path
from shutil import copyfile
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parent
out = root / "dist"
out.mkdir(exist_ok=True)
for old in ("converter-web.zip","ireal.mjs","fflate.mjs"):
    (out/old).unlink(missing_ok=True)
modules = root / "node_modules"
for name in ("index.html", "converter.js", "LICENSE"):
    copyfile(root / name, out / name)
copyfile(modules / "@music-i18n/ireal-musicxml/build/ireal-musicxml.mjs", out / "ireal.js")
copyfile(modules / "fflate/esm/browser.js", out / "fflate.js")
notices = [(root / "LICENSE").read_text(), (root / "parser-notices.txt").read_text()]
with ZipFile(out / "source.zip", "w", ZIP_DEFLATED) as archive:
    for name in ("index.html","converter.js","LICENSE","parser-notices.txt","README.md","package.json","package-lock.json","build.py"):
        archive.write(root/name,name)
    for directory in json.loads((root/"package-lock.json").read_text())["packages"]:
        if not directory:
            continue
        package = root / directory
        notices.append(directory)
        for path in sorted(package.rglob("*")):
            if not path.is_file() or "node_modules" in path.relative_to(package).parts:
                continue
            archive.write(path,path.relative_to(root))
            if path.name.lower().startswith(("license","licence","copying","notice")):
                notices.append(path.read_text(encoding="utf-8",errors="replace"))
(out/"NOTICES.txt").write_text("\n\n".join(notices),encoding="utf-8")

release = root / "release"
release.mkdir(exist_ok=True)
with ZipFile(release / "converter-web.zip","w",ZIP_DEFLATED) as archive:
    for name in ("index.html","converter.js","ireal.js","fflate.js","LICENSE","NOTICES.txt","source.zip"):
        archive.write(out/name,name)
