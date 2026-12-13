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
