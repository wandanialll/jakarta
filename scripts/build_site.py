"""Build site/data.json from data/trip.yaml and todo.md for the static itinerary site."""
import json, re
from pathlib import Path
import yaml

ROOT = Path(__file__).resolve().parent.parent
trip = yaml.safe_load((ROOT / "data/trip.yaml").read_text())
todo = [{"text": m.group(2), "done": m.group(1) == "x"}
        for m in re.finditer(r"^- \[( |x)\] (.+)$", (ROOT / "todo.md").read_text(), re.M)]
trip["todo"] = todo
(ROOT / "site/data.json").write_text(json.dumps(trip, ensure_ascii=False, indent=1))

# Pre-render the itinerary as plain HTML so readers without JavaScript (including AI link readers) see it.
from html import escape as e
parts = []
for d in trip["days"]:
    parts.append(f"<h2>{e(d['title'])}</h2><ul>")
    for s in d["stops"]:
        bits = [f"<b>{e(s['time'])} {e(s['name'])}</b>"]
        if s.get("transport"): bits.append(e(s["transport"]))
        if s.get("notes"): bits.append(e(s["notes"]))
        if s.get("maps"): bits.append(f'<a href="{e(s["maps"])}">Map</a>')
        parts.append("<li>" + " · ".join(bits) + "</li>")
    parts.append("</ul>")
parts.append("<h2>Confirm before you go</h2><ul>" + "".join(f"<li>{'[x]' if t['done'] else '[ ]'} {e(t['text'])}</li>" for t in todo) + "</ul>")
page = ROOT / "site/index.html"
assert "<!--STATIC-->" in page.read_text(), "site/index.html is already rendered; restore it with git checkout"
page.write_text(page.read_text().replace("<!--STATIC-->", "\n".join(parts)))
