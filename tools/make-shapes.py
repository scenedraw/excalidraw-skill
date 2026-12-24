"""Builds skills/excalidraw/scripts/shapes.json from Scenedraw's system design
library ("System Design Components" by Rohan Pithadiya, MIT).

  python3 tools/make-shapes.py path/to/system-design.excalidrawlib
"""
import json
import sys

# Shape name -> item in the library.
ITEMS = {
    "database": 6,
    "object-storage": 7,
    "cold-storage": 8,
    "document-db": 9,
    "columnar-db": 10,
    "graph-db": 11,
    "auth": 14,
    "dns": 15,
    "load-balancer": 16,
    "queue": 17,
    "pipeline": 18,
    "cdn": 20,
    "mobile": 22,
    "browser": 23,
}
KEEP = """type x y width height angle strokeColor backgroundColor fillStyle
strokeWidth strokeStyle roughness opacity roundness points startArrowhead
endArrowhead text originalText fontSize fontFamily textAlign verticalAlign
lineHeight""".split()


def short(value):
    if isinstance(value, float):
        return round(value, 1)
    if isinstance(value, list):
        return [short(v) for v in value]
    return value


source = json.load(open(sys.argv[1]))
library = source.get("library") or [i["elements"] for i in source["libraryItems"]]
shapes = {}
for name, index in ITEMS.items():
    item = library[index]
    label = next((e for e in item if e.get("containerId")), None)
    cover = next(e for e in item if e.get("opacity") == 0 or (label and e["id"] == label["containerId"]))
    left, top = cover["x"], cover["y"]
    parts = [e for e in item if e is not cover and e is not label]
    if name == "browser":
        # The original shows a Google page.
        parts = [e for e in parts if e["type"] != "text"]
    height = cover["height"]
    if name == "load-balancer":
        # The library leaves room for a label at the bottom. Ours goes below.
        height = parts[0]["height"] = 150
    elif label and name not in ("auth", "pipeline"):
        height = label["y"] - top - 4
    shapes[name] = {
        "width": round(cover["width"]),
        "height": round(height),
        "parts": [
            {k: short(e[k] - (left if k == "x" else top if k == "y" else 0) if k in "xy" else e[k]) for k in KEEP if k in e}
            for e in parts
        ],
    }
lines = ",\n".join(f"  {json.dumps(n)}: {json.dumps(s, separators=(',', ':'), ensure_ascii=False)}" for n, s in shapes.items())
open("skills/excalidraw/scripts/shapes.json", "w").write("{\n" + lines + "\n}\n")
print({n: (s["width"], s["height"], len(s["parts"])) for n, s in shapes.items()})
