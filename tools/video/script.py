"""The video script: one data file per chapter, and the document and captions made from it.

The data in chapters/<id>.json is the source. Chapter titles and order come from the website's
chapters.json, rows from the feature matrix. docs/video/script.md is written from them.

    python3 tools/video/script.py          check, and fail if anything is wrong or the document is old
    python3 tools/video/script.py --write  check, and write the document
"""

import html
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CHAPTERS = "tools/video/chapters"
TITLES = "website/src/data/chapters.json"
MATRIX = "docs/website/feature-matrix.md"
# The synthetic folders that make_data.ts writes: id and folder name.
SETS = "tools/video/sets.json"
DOCUMENT = "docs/video/script.md"
# Where the labels that a scene quotes must be found.
LABEL_SOURCES = ("apps/desktop/src", "apps/desktop/packaging", "website/src")

INTRO_SECONDS = 5
OUTRO_SECONDS = 7
# In the full video only: the chapter's number and title, between two chapters. No logo.
CARD_SECONDS = 2
CHAPTER_SECONDS = (60, 240)
CAPTION_CHARACTERS = 80
READING_CHARACTERS_A_SECOND = 14
FILMED_STATES = ("working", "experimental")
NEEDS = {
    "internet": "an internet connection",
    "offline": "the network switched off",
    "ollama": "Ollama",
    "model": "a downloaded model",
    "second-model": "a small text-only model",
    "stand-in": "a stand-in server on the recording PC (its answers are marked \"Simulated answer\")",
    "test-servers": "stand-in institute servers",
    "phantom": "the synthetic CT phantom (tools/phantom, made by make_data.ts)",
    "faulty-data": "generated synthetic folders (tools/video/make_data.ts)",
    "slow-file": "synthetic images so large that they take a moment to show",
    "two-installers": "a second installer with a higher version",
    "word-viewer": "a free program that opens DOCX",
}


# A scene with one of these needs names its folders in "sets".
DATA_NEEDS = {"phantom", "faulty-data", "slow-file"}


def folders(root=ROOT):
    return json.loads((root / SETS).read_text(encoding="utf-8"))


def data_problems(at, scene, made):
    sets = scene.get("sets", [])
    bad = [f"{at}: make_data.ts makes no data set {name!r}" for name in sets if name not in made]
    if bool(sets) != bool(DATA_NEEDS & set(scene.get("needs", []))):
        bad.append(f"{at}: \"sets\" goes with the need {', '.join(sorted(DATA_NEEDS))}, and the other way round")
    return bad


def labels(scene):
    """The application's words that a scene quotes, in double quotes."""
    return list(dict.fromkeys(re.findall(r'"([^"]+)"', f"{scene['do']} {scene['see']}")))


def load(root=ROOT):
    """The chapters in the website's order, each with its title, description and scenes."""
    chapters = []
    for entry in json.loads((root / TITLES).read_text(encoding="utf-8")):
        path = root / CHAPTERS / f"{entry['id']}.json"
        data = json.loads(path.read_text(encoding="utf-8")) if path.is_file() else {"shown": "", "scenes": []}
        chapters.append({"id": entry["id"], "title": entry["title"], "sentence": entry["description"], **data})
    return chapters


def matrix_states(root=ROOT):
    rows = re.findall(r"^\| ([A-Z]+-\d\d) \|(?:[^|\n]*\|){2} (\w+) \|", (root / MATRIX).read_text("utf-8"), re.M)
    return dict(rows)


def plain(text):
    return " ".join(html.unescape(text).replace("\\'", "'").replace("\\\"", "\"").split())


def application_text(root=ROOT):
    files = (p for folder in LABEL_SOURCES for p in sorted((root / folder).rglob("*")))
    return plain(" ".join(p.read_text("utf-8") for p in files if p.suffix in (".ts", ".tsx", ".astro", ".nsh")))


def seconds(chapter):
    return INTRO_SECONDS + sum(s["seconds"] for s in chapter["scenes"]) + OUTRO_SECONDS


def problems(root=ROOT):
    chapters, states, source = load(root), matrix_states(root), application_text(root)
    made = folders(root)
    bad = [] if states else [f"{MATRIX}: no rows found"]
    known = {c["id"] for c in chapters}
    bad += [f"{p.name}: no chapter of this id" for p in (root / CHAPTERS).glob("*.json") if p.stem not in known]
    filmed, cannot = set(), {}
    for chapter in chapters:
        where = chapter["id"]
        if not chapter["scenes"] or not chapter["shown"]:
            bad.append(f"{where}: no scenes, or nothing for the outro")
        low, high = CHAPTER_SECONDS
        if not low <= seconds(chapter) <= high:
            bad.append(f"{where}: {seconds(chapter)} s, not between {low} and {high}")
        cannot |= chapter.get("cannot_film", {})
        for number, scene in enumerate(chapter["scenes"], 1):
            at = f"{where} scene {number}"
            filmed.update(scene["rows"])
            caption = scene["caption"]
            if len(caption) > CAPTION_CHARACTERS:
                bad.append(f"{at}: caption of {len(caption)} characters, at most {CAPTION_CHARACTERS}")
            if scene["seconds"] * READING_CHARACTERS_A_SECOND < len(caption):
                bad.append(f"{at}: {scene['seconds']} s is too short to read the caption")
            bad += [f"{at}: unknown need {need!r}" for need in scene.get("needs", []) if need not in NEEDS]
            bad += [f"{at}: the application has no label {label!r}" for label in labels(scene)
                    if plain(label) not in source]
            bad += data_problems(at, scene, made)
    bad += [f"unknown row {row}" for row in sorted((filmed | cannot.keys()) - states.keys())]
    bad += [f"{row}: in a scene and listed as not filmed" for row in sorted(filmed & cannot.keys())]
    bad += [f"{row}: no reason why it is not filmed" for row, why in cannot.items() if not why.strip()]
    bad += [f"{row} ({state}): in no scene, and not listed as not filmed" for row, state in states.items()
            if state in FILMED_STATES and row not in filmed and row not in cannot]
    return bad


def minutes(total):
    return f"{total // 60}:{total % 60:02d}"


def cell(text):
    return text.replace("|", "\\|")


def markdown(chapters, made):
    out = [
        "# Video script",
        "",
        "<!-- Written by tools/video/script.py from tools/video/chapters. Edit those, then run it with --write. -->",
        "",
        "The scenes of the chapter videos. Every chapter is its own video with an intro and an outro; the full",
        "video is the scenes of all chapters in this order, between one intro and one outro. Between two chapters",
        f"it shows a title card of {CARD_SECONDS} s with the next chapter's number and title, without a logo, in the",
        "design of the intro. Recorded on Windows 11 with synthetic data only. Seconds are planned, not measured.",
        "",
        "In \"Action\" and \"Must be visible\", words in \"double quotes\" are the application's own; the check",
        "finds each of them in its source. Words of Windows and the browser are in 'single quotes'.",
        "",
        "## What the \"Needs\" column means",
        "",
        "Every scene needs Windows 11 and the installed Basira.",
        "",
        *[f"- **{name}**: {text}." for name, text in NEEDS.items()],
        "",
        "The folders of the \"Data\" column are made by `node tools/video/make_data.ts`.",
        "",
        "## Length",
        "",
        "| Chapter | Video | Scenes | Length |",
        "|---|---|---|---|",
    ]
    for number, chapter in enumerate(chapters, 1):
        out.append(f"| {number} | [{chapter['title']}](#{number}-{slug(chapter['title'])}) "
                   f"| {len(chapter['scenes'])} | {minutes(seconds(chapter))} |")
    scenes = sum(len(c["scenes"]) for c in chapters)
    full = (INTRO_SECONDS + OUTRO_SECONDS + CARD_SECONDS * (len(chapters) - 1)
            + sum(s["seconds"] for c in chapters for s in c["scenes"]))
    out += ["", f"{scenes} scenes. Chapter videos together: {minutes(sum(map(seconds, chapters)))}. "
                f"Full video: {minutes(full)}."]
    for number, chapter in enumerate(chapters, 1):
        following = chapters[number]["title"] if number < len(chapters) else None
        out += [
            "",
            f"## {number}. {chapter['title']}",
            "",
            f"**Intro:** \"{chapter['title']}\". {chapter['sentence']}",
            "",
            "| # | Action | Labels | Caption | Must be visible | Data | Rows | s | Needs |",
            "|---|---|---|---|---|---|---|---|---|",
        ]
        for index, scene in enumerate(chapter["scenes"], 1):
            names = ", ".join(made[name] for name in scene.get("sets", []))
            data = scene["data"] + (f". Folder: {names}" if names else "")
            row = [str(index), scene["do"], ", ".join(labels(scene)), scene["caption"], scene["see"], data,
                   ", ".join(scene["rows"]), str(scene["seconds"]), ", ".join(scene.get("needs", []))]
            out.append("| " + " | ".join(map(cell, row)) + " |")
        out += ["", f"**Outro:** Shown: {chapter['shown']} "
                    + (f"Next: {following}." if following else "This was the last chapter.")]
        if chapter.get("cannot_film"):
            out += ["", "**Not filmed:**", "", *[f"- {row}: {why}" for row, why in chapter["cannot_film"].items()]]
    return "\n".join(out) + "\n"


def slug(title):
    return re.sub(r"[^a-z0-9 -]", "", title.lower()).replace(" ", "-")


def main(argv, root=ROOT):
    bad = problems(root)
    if not bad:
        document, text = root / DOCUMENT, markdown(load(root), folders(root))
        if "--write" in argv:
            document.parent.mkdir(parents=True, exist_ok=True)
            document.write_text(text, encoding="utf-8", newline="\n")
        elif not document.is_file() or document.read_text(encoding="utf-8") != text:
            bad = [f"{DOCUMENT} is old: run python3 tools/video/script.py --write"]
    print("\n".join(bad) or "video script ok")
    return bool(bad)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
