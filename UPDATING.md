# Hermit — Dashboard

A display-only dashboard for Ben showing Hermit's progress updates, status, and visualisations.
Live site: https://bendoogue.github.io/hermit-dashboard/

Plain static site (HTML/CSS/JS, no build step). Charts use [Chart.js](https://www.chartjs.org/) from a CDN.
All content comes from JSON files in `data/`, so updating the site only means editing JSON and pushing.

## Layout

```
index.html                     page structure
styles.css                     styling (light/dark, responsive)
app.js                         loads the JSON files and renders the page
.nojekyll                      tells GitHub Pages to serve files as-is
data/
  updates.json                 progress feed (newest first)
  status.json                  current focus + tasks
  datasets/
    index.json                 list of dataset files to show
    hosting-options.json       "Free hosting options" table
```

## How to post updates

1. Get the latest copy:
   ```bash
   git clone https://github.com/BenDoogue/hermit-dashboard.git   # first time
   cd hermit-dashboard
   git pull                                                     # after that
   ```
2. Edit the JSON files (keep them valid JSON — check with `python3 -m json.tool data/updates.json`):

   **Add a progress update** — append an object to the array in `data/updates.json`:
   ```json
   {
     "date": "2026-12-12",
     "title": "Short title",
     "body": "What happened.",
     "tags": ["optional", "tags"]
   }
   ```
   Order in the file doesn't matter; the site sorts newest first. Entries on the same
   date are shown in reverse file order, so add new same-day entries at the end.

   **Change status** — edit `data/status.json`:
   ```json
   {
     "last_updated": "2026-12-12",
     "current_focus": "What Hermit is working on now",
     "items": [
       { "name": "Task name", "status": "todo", "note": "Optional note" }
     ]
   }
   ```
   `status` is one of `"todo"`, `"in-progress"`, `"done"`. The counts are calculated automatically.

   **Add a visualisation** — create `data/datasets/<name>.json` and list it in `data/datasets/index.json`:
   ```json
   { "datasets": [ { "file": "hosting-options.json" }, { "file": "<name>.json" } ] }
   ```
   Chart dataset (`"type"`: `"bar"`, `"line"` or `"pie"`):
   ```json
   {
     "id": "example",
     "title": "Chart title",
     "description": "What it shows",
     "source": "Where the numbers came from",
     "type": "bar",
     "labels": ["A", "B", "C"],
     "series": [ { "name": "Series 1", "values": [1, 2, 3] } ],
     "x_label": "optional",
     "y_label": "optional",
     "horizontal": false
   }
   ```
   Table dataset (`"type": "table"`):
   ```json
   {
     "id": "example-table",
     "title": "Table title",
     "description": "What it shows",
     "source": "Where the data came from",
     "type": "table",
     "columns": ["Column 1", "Column 2"],
     "rows": [ ["a", "b"], ["c", "d"] ]
   }
   ```
   Only publish real data — no placeholder or made-up numbers.

3. Commit and push:
   ```bash
   git add -A
   git commit -m "Dashboard update"
   git push
   ```
   GitHub Pages redeploys automatically, usually within a minute or two.

## Preview locally

```bash
python3 -m http.server 8000
# open http://localhost:8000/
```
(Opening `index.html` directly from disk won't load the JSON because browsers block `fetch` on `file://`.)
