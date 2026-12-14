"""Build the static site in site/ from the repo's source files.

Outputs (all generated, none committed except the template site/index.html):
  site/data.json        trip data + checklist for the interactive itinerary
  site/index.html       the template, with the itinerary pre-rendered as plain HTML
  site/docs/**.html     every Markdown file in the repo, rendered, with working links
  site/raw/**           every source file, unchanged
  site/llms.txt         a starting point for AI assistants

Needs: pyyaml, markdown. Run from anywhere: python3 scripts/build_site.py
"""
import json
import os
import posixpath
import re
import shutil
import subprocess
from html import escape as e
from pathlib import Path

import markdown
import yaml

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "site"
REPO_URL = "https://github.com/wandanialll/jakarta"
SITE_URL = "https://wandanialll.github.io/jakarta"

# ---------------------------------------------------------------- source files

def tracked_files():
    """Files tracked by Git, excluding the generated site."""
    out = subprocess.run(["git", "ls-files", "--cached", "--others", "--exclude-standard"], cwd=ROOT, capture_output=True, text=True, check=True).stdout
    return [f for f in out.splitlines() if not f.startswith("site/")]

def last_change(rel):
    """Date and short hash of the last commit touching a file ('' if unknown)."""
    out = subprocess.run(["git", "log", "-1", "--format=%cs %h", "--", rel],
                         cwd=ROOT, capture_output=True, text=True).stdout.strip()
    return out

FILES = tracked_files()
# Pages: every Markdown file except the generated bundle, which is published raw.
PAGES = [f for f in FILES if f.endswith(".md") and f != "CONTEXT.md"]
DIRS = sorted({posixpath.dirname(f) for f in PAGES if posixpath.dirname(f)})

# ---------------------------------------------------------------- data.json

trip = yaml.safe_load((ROOT / "data/trip.yaml").read_text())
todo = [{"text": m.group(2), "done": m.group(1) == "x"}
        for m in re.finditer(r"^- \[( |x)\] (.+)$", (ROOT / "todo.md").read_text(), re.M)]
trip["todo"] = todo
SITE.mkdir(exist_ok=True)
(SITE / "data.json").write_text(json.dumps(trip, ensure_ascii=False, indent=1))

# ---------------------------------------------------------------- raw files

raw = SITE / "raw"
if raw.exists():
    shutil.rmtree(raw)
for f in FILES + ["CONTEXT.md"]:
    src = ROOT / f
    if src.is_file():
        dst = raw / f
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(src, dst)

# ---------------------------------------------------------------- Markdown pages

def page_path(rel):
    """Repo path of a Markdown file -> output path under site/docs/."""
    return "docs/" + rel[:-3] + ".html"

def dir_page(rel_dir):
    return "docs/" + rel_dir + "/index.html"

def rewrite_link(href, src_rel, out_rel):
    """Point a link in a Markdown file at the right place on the site."""
    if re.match(r"^[a-z]+:|^#|^//", href):
        return href
    path, _, frag = href.partition("#")
    target = posixpath.normpath(posixpath.join(posixpath.dirname(src_rel), path)) if path else src_rel
    if target in PAGES:
        dest = page_path(target)
    elif target.rstrip("/") in DIRS:
        dest = dir_page(target.rstrip("/"))
    elif target in FILES or target == "CONTEXT.md":
        dest = "raw/" + target
    else:
        return href
    rel = posixpath.relpath(dest, posixpath.dirname(out_rel))
    return rel + ("#" + frag if frag else "")

def render_md(text, src_rel, out_rel):
    md = markdown.Markdown(extensions=["tables", "fenced_code", "toc", "sane_lists"])
    body = md.convert(text)
    body = re.sub(r'href="([^"]+)"', lambda m: 'href="%s"' % rewrite_link(m.group(1), src_rel, out_rel), body)
    # Task lists: "- [ ] x" / "- [x] x"
    body = body.replace("<li>[ ] ", '<li class="task"><input type="checkbox" disabled> ')
    body = body.replace("<li>[x] ", '<li class="task"><input type="checkbox" checked disabled> ')
    # External links open in a new tab.
    body = re.sub(r'<a href="(https?://[^"]+)"', r'<a href="\1" target="_blank" rel="noopener"', body)
    return body

def title_of(text, fallback):
    m = re.search(r"^# (.+)$", text, re.M)
    return m.group(1).strip() if m else fallback

GROUPS = [
    ("The trip", lambda f: f.startswith("plan/") or f in ("README.md", "todo.md", "decisions.md")),
    ("Research", lambda f: f.startswith("docs/research/")),
    ("How the repo works", lambda f: f.startswith("docs/") and not f.startswith("docs/research/")),
    ("Instructions for assistants", lambda f: f in ("AGENTS.md", "PROMPT.md", "CLAUDE.md", "GEMINI.md") or f.startswith(".github/")),
    ("Session notes", lambda f: f.startswith("notes/")),
]
ORDER = ["README.md", "plan/overview.md", "plan/itinerary.md", "plan/checks.md", "plan/money.md",
         "plan/getting-around.md", "plan/sources.md", "todo.md", "decisions.md"]

def grouped():
    out, seen = [], set()
    for name, test in GROUPS:
        items = [f for f in PAGES if test(f) and f not in seen]
        items.sort(key=lambda f: (ORDER.index(f) if f in ORDER else 99, f))
        seen.update(items)
        if items:
            out.append((name, items))
    rest = [f for f in PAGES if f not in seen]
    if rest:
        out.append(("Other", sorted(rest)))
    return out

TITLES = {f: title_of((ROOT / f).read_text(), f) for f in PAGES}

def layout(title, body, out_rel, src_rel=None):
    up = posixpath.relpath(".", posixpath.dirname(out_rel)) or "."
    nav = [("Itinerary", f"{up}/index.html"), ("Docs", f"{up}/docs/index.html"),
           ("Checks", f"{up}/docs/plan/checks.html"),
           ("Research", f"{up}/docs/docs/research/2026-12-13-verification.html"),
           ("Raw files", f"{up}/docs/raw.html")]
    nav_html = " · ".join(f'<a href="{h}">{n}</a>' for n, h in nav)
    meta = ""
    if src_rel:
        changed = last_change(src_rel)
        meta = (f'<p class="meta">Source: <a href="{REPO_URL}/blob/main/{src_rel}" target="_blank" rel="noopener">{e(src_rel)}</a>'
                f' · <a href="{up}/raw/{src_rel}">raw</a>'
                f' · <a href="{REPO_URL}/commits/main/{src_rel}" target="_blank" rel="noopener">history</a>'
                + (f" · last changed {e(changed)}" if changed else "") + "</p>")
    return f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(title)} · Jakarta trip</title><link rel="stylesheet" href="{up}/docs.css"></head>
<body><header><nav>{nav_html}</nav></header><main>{meta}{body}</main>
<footer>Generated from <a href="{REPO_URL}">{REPO_URL.split('github.com/')[1]}</a>. Every page links to its source file and its history.</footer>
</body></html>
"""

docs = SITE / "docs"
if docs.exists():
    shutil.rmtree(docs)
for f in PAGES:
    out = page_path(f)
    text = (ROOT / f).read_text()
    (SITE / out).parent.mkdir(parents=True, exist_ok=True)
    (SITE / out).write_text(layout(TITLES[f], render_md(text, f, out), out, f))

# Folder pages (e.g. notes/) list what is inside.
for d in DIRS:
    out = dir_page(d)
    items = [f for f in PAGES if posixpath.dirname(f) == d]
    li = "".join(f'<li><a href="{posixpath.relpath(page_path(f), posixpath.dirname(out))}">{e(TITLES[f])}</a> <span class="meta">{e(f)}</span></li>' for f in sorted(items))
    (SITE / out).parent.mkdir(parents=True, exist_ok=True)
    (SITE / out).write_text(layout(d, f"<h1>{e(d)}/</h1><ul>{li}</ul>", out))

# Contents page: docs/README.md, then every page by group.
out = "docs/index.html"
intro = render_md((ROOT / "docs/README.md").read_text(), "docs/README.md", out) if (ROOT / "docs/README.md").exists() else "<h1>Documentation</h1>"
allpages = "<h2>All pages</h2>" + "".join(
    f"<h3>{e(name)}</h3><ul>" + "".join(
        f'<li><a href="{posixpath.relpath(page_path(f), "docs")}">{e(TITLES[f])}</a> <span class="meta">{e(f)}</span></li>' for f in items) + "</ul>"
    for name, items in grouped())
(SITE / out).write_text(layout("Documentation", intro + allpages, out, "docs/README.md" if (ROOT / "docs/README.md").exists() else None))

# Raw files page.
out = "docs/raw.html"
li = "".join(f'<li><a href="../raw/{e(f)}">{e(f)}</a></li>' for f in sorted(FILES + ["CONTEXT.md"]))
(SITE / out).write_text(layout("Raw files", "<h1>Raw files</h1><p>Every source file in the repo, unchanged. "
                               "<code>CONTEXT.md</code> bundles the whole plan in one file for AI assistants.</p>"
                               f"<ul>{li}</ul>", out))

# ---------------------------------------------------------------- llms.txt

(SITE / "llms.txt").write_text(f"""# Jakarta trip plan

> Shared plan for a trip to Jakarta, 8–11 January 2027, from Kuala Lumpur. Kept on GitHub and used by several AI assistants.

Start here: {SITE_URL}/raw/CONTEXT.md (the whole plan and the instructions for assistants, in one file).
To suggest a change, follow the contribution URL instructions at the top of CONTEXT.md. The static trial saves proposals locally only. Never claim to have changed the plan yourself.

## Plan
- [Itinerary]({SITE_URL}/raw/plan/itinerary.md)
- [Checks: verified hours, costs, what to bring]({SITE_URL}/raw/plan/checks.md)
- [Structured data]({SITE_URL}/raw/data/trip.yaml)
- [To-do]({SITE_URL}/raw/todo.md)
- [Decisions]({SITE_URL}/raw/decisions.md)

## Documentation
- [How the repo works]({SITE_URL}/raw/docs/how-it-works.md)
- [Research log]({SITE_URL}/raw/docs/research/2026-12-13-verification.md)
- [All raw files]({SITE_URL}/docs/raw.html)
""")

# ---------------------------------------------------------------- pre-rendered itinerary

BADGE = {"ok": "Checked", "fix": "Changed", "check": "To confirm"}
parts = []
for d in trip["days"]:
    parts.append(f"<h2>{e(d['title'])}</h2><ul>")
    for s in d["stops"]:
        bits = [f"<b>{e(s['time'])} {e(s['name'])}</b>"]
        if s.get("transport"): bits.append(e(s["transport"]))
        if s.get("notes"): bits.append(e(s["notes"]))
        if s.get("maps"): bits.append(f'<a href="{e(s["maps"])}">Map</a>')
        c = s.get("check")
        if c: bits.append(f'{BADGE.get(c["status"], c["status"])}: {e(c["note"])} (<a href="{e(c["source"])}">source</a>)')
        parts.append("<li>" + " · ".join(bits) + "</li>")
    parts.append("</ul>")
parts.append("<h2>Confirm before you go</h2><ul>" + "".join(f"<li>{'[x]' if t['done'] else '[ ]'} {e(t['text'])}</li>" for t in todo) + "</ul>")
parts.append('<p>Full plan, checks, research and sources: <a href="docs/index.html">documentation</a> · <a href="raw/CONTEXT.md">CONTEXT.md</a></p>')
page = SITE / "index.html"
assert "<!--STATIC-->" in page.read_text(), "site/index.html is already rendered; restore it with git checkout"
page.write_text(page.read_text().replace("<!--STATIC-->", "\n".join(parts)))

print(f"Built {len(PAGES)} pages, {len(DIRS)} folder pages, {len(FILES) + 1} raw files")
