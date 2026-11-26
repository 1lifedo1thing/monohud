"""Pack the canonical skill and the built ESM renderer for standalone use."""
from argparse import ArgumentParser
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    output = parser.parse_args().output.resolve()
    package = Path(__file__).resolve().parents[1]
    skill = package / "skills" / "hologram-modeler"
    renderer = package / "dist" / "index.js"
    if not renderer.is_file():
        parser.error("Build @monohud/hologram before packing.")
    if output.is_relative_to(skill) or output.suffix.lower() != ".zip":
        parser.error("Choose a .zip path outside the skill directory.")
    sources = [(path, path.relative_to(skill)) for path in sorted(skill.rglob("*")) if path.is_file()]
    sources.extend([(renderer, "assets/renderer.mjs"), (package / "LICENSE", "assets/renderer-LICENSE.txt")])
    for name in ("gallery-ui.js", "gallery-ui.css"):
        source = package / "dist" / name
        if not source.is_file():
            parser.error("Build the gallery UI before packing.")
        sources.append((source, "assets/" + name))
    with ZipFile(output, "w", compression=ZIP_DEFLATED) as archive:
        for source, destination in sources:
            archive.write(source, Path(skill.name) / destination)


if __name__ == "__main__":
    main()
