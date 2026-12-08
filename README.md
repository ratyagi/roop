# Roop

रूप (roop) means form: the shape you are growing into. Roop is a private, kind place to watch that happen.

A private weight trend tracker. A noise-filtered trend line, a goal date with a likely window and probabilities, waist-to-height and waist-to-hip ratios, BMI, and a self-check of how accurate its own forecasts have been.
Static site. No server, no accounts, no tracking. Sidebar layout on desktop, full-screen app with a bottom bar on phones.

## What it does with your numbers

- **Trend weight**: a Kalman filter treats each reading as true weight plus scale noise and learns your noise level from your own data. Missing days are skipped, not invented.
- **Pace**: kg per week with an uncertainty band, so a shaky pace looks shaky.
- **Goal date**: thousands of simulated futures from the fitted model. You get the most likely date and a 10th to 90th percentile window.
- **Self-check**: it replays your history, forecasting 7 days ahead at every point, and compares with what happened. If past forecasts were too confident, ranges are widened. This runs in the background; there is no screen for it.
- **Keep steady mode**: after you reach a goal, track time inside a range instead.
- **Navigation**: Today, Logs, Progress and Settings, with the + button in the middle on phones. Progress is one screen: the weight chart, the calories calendar, waist and hip, and your readings.
- **Filler cards**: on wide screens, picture cards fill the empty space next to the calendar on Progress and under the goal card on Today. Pictures rotate every 5 seconds. When cards stack (phones, narrow windows) the filler cards are hidden. Pictures live in `icons/` and are listed in `ART` in `app.js`.
- **Today screen**: distance to goal, whether you are on pace, the likely goal date, the trend chart with forecast, a what-if pace slider, the last 7 days (trend change and how many days you logged), and your body ratios.
- **Pace status** ("Nice and steady", "A little slower than planned", "Holding steady", "Up a little for now"): your recent trend pace compared with your weekly target. The target comes from your target date if you set one, otherwise 0.5% of your weight per week. Within 90% of the target counts as on pace.
- **Body measurements**: log waist (at navel level) and hip (widest part). Today shows waist-to-height, waist-to-hip and BMI as a switch of three numbers; the one you pick is drawn as an arc split into its real bands, with your band coloured and a dot at your exact value. "How to read and measure this" opens the band meanings, measuring tips and history.
- **Calories**: log one total for the day from the + button (Calories tab). Today shows an arc from 0 to 1,800 that fills to what you ate, with a tick at your daily budget: green within budget, amber over budget, red over 1,800. Progress shows the last 7 days and a month calendar coloured the same way (dashed = not logged). Set the budget in Settings; each day keeps the budget it was logged with, so changing it later does not recolour past days. The 1,800 total is fixed.
- **Look**: warm and rounded, inspired by how calm apps like Headspace keep things gentle (one clear next step, kind wording, soft slow motion), with its own rose palette and रूप logo.
- **Themes**: Day (default, warm off-white) and Evening (deep navy with warm text). Switch with the sun and moon at the top of Today, or in Settings > Appearance. It is saved per device.
- Decimals work in every field (72.4, 72,4, 169.5, 5 ft 6.5 in).

## How your data stays private

- The site (GitHub Pages) holds **code only**. Anyone who finds the URL sees an empty app.
- Your readings live in **this browser** (localStorage).
- Optional: a copy goes into a **separate private repo** so phone and laptop match. The app writes that file for you each time you log.
- Sync runs when you open Roop and a few seconds after you save. Automatic syncs are at least 30 seconds apart, and after a failure Roop waits longer each time (up to 15 minutes, or until GitHub's limit resets). Connect and sync in Settings always runs right away.
- `.gitignore` blocks spreadsheets and data files from the public repo.
- The page asks search engines not to index it.

Worth flagging:
- Do not add your Excel file or `data.json` to the public repo.
- The sync token sits in this browser's storage. Use a token limited to the one private repo.

## Updating the live site after changing files

```
git add .
git commit -m "Update Roop"
git push
```

Pages redeploys in about a minute. Open Roop and a **New version ready · Reload** message appears. Roop never reloads by itself, so tap Reload when you are ready.

## Setup (about 10 minutes)

### 1. Put the app online
- Create a **public** repo named `roop`.
- Upload everything in this folder to it.
- Repo Settings > Pages > Source: `main` branch, `/ (root)`.
- Your app is at `https://YOUR-NAME.github.io/roop/`.

### 2. Make the private data repo
- Create a **private** repo named `roop-data`.
- Tick "Add a README" so it has a branch.

### 3. Make a limited token
- GitHub > Settings > Developer settings > Personal access tokens > Fine-grained tokens.
- Repository access: **Only select repositories** > `roop-data`.
- Permissions > Repository > **Contents: Read and write**. Nothing else.
- Set an expiry (1 year is fine). Copy the token.

### 4. Connect the app
- Open the app > **Settings** tab.
- Import your Excel sheet (first sheet, a Date column and a Weight column).
- Fill in height, goal weight, target date. Settings save as you type; there is no Save button.
- Imports show the date order and unit they detected. Check both before you confirm. Sync only connects to a private repo.
- Private sync: username, `roop-data`, file `data.json`, paste token > **Connect and sync**.
- Repeat the connect step on your other devices. They pull the same data.

### 5. Put it on your phone
- iPhone: Safari > Share > Add to Home Screen.
- Android: Chrome menu > Install app.

## Daily use

- Tap **+** and type today's weight. Takes 5 seconds. Switch to the **Waist and hip** tab in the same sheet to log measurements. Your ratios update on Today after you save.
- Past days: change the date in the same sheet.
- Missed days are filled in with a straight line and shown as hollow dots.
- Want to keep using Excel? Re-import the sheet any time. It merges by date.
- **Export to Excel** gives you a fresh `.xlsx` from the app.
- **Restore backup** shows what the file holds and asks before it changes anything. Erase and restore take a moment on purpose, so you can see them happen.
- Motion is used only to show a change (a gauge mark sliding to a new value, the forecast fading in after a range change) and switches off when your device's reduce-motion setting is on.

## What data.json looks like

Your private repo holds two files: `data.json` (weights, measurements, settings) and `logs.json` (your logs). Both are plain, readable JSON.

```json
{
  "app": "Roop",
  "format": 2,
  "settings": { "unit": "kg", "heightCm": 168.91, "goalKg": 75, "changed": "..." },
  "weights": [
    { "date": "2026-12-02", "kg": 79.9, "changed": "2026-12-02T12:40:11.204Z" }
  ],
  "measurements": [
    { "date": "2026-11-09", "waistCm": 80.26, "waistIn": 31.6, "hipCm": 103.89, "hipIn": 40.9, "changed": "..." }
  ],
  "calories": [
    { "date": "2026-12-04", "kcal": 1450, "budget": 1200, "changed": "..." }
  ],
  "removed": [
    { "type": "weight", "date": "2026-12-01", "changed": "..." }
  ]
}
```

- One record per line, sorted by date.
- Weights are stored in kg and lengths in cm, whatever units you display. The inch values are there only to make the file easy to read.
- `changed` is when that record was last edited. When two devices disagree, the newer edit wins.
- `removed` keeps a note of deleted records, so a delete on one device also deletes on the other.
- Older files (format 1) still load and are rewritten in this format on the next sync. Backup files use the same format, plus your logs.

## Logs tab
- Three short journals for the days food noise hits: **Moment log** (30 seconds, any number per day), **Evening log** (2 minutes, one per day) and **Weekly review** (10 minutes, one per week, dated by the week's last day).
- Pick a date once at the top. Everything you add goes on that date. Tap a saved log to edit or delete it.
- The weekly review pre-selects the triggers that came up most in that week's moment logs. Change them freely.
- In the Moment log you can pick several feelings. Choosing **Other** opens a short text box for your own words. Every text field has a limit (shown as "N left" when you get close). Older logs with a single feeling still open and display normally.
- Logs are stored on this device and, once sync is connected, in `logs.json` next to `data.json` in the same private repo. Each sync merges with the file first, so two devices never overwrite each other.
- Settings > Erase all logs clears them. Backup files include logs.

## What the numbers mean

- **Trend weight**: Kalman filter estimate of true weight. Daily readings swing 1 to 2 kg from water.
- **Pace**: the filter's own estimate of kg per week, with an 80% band. It slows down over time (damped), as real loss usually does.
- **Forecast**: the dotted blue line is the model's expectation, the shaded area the likely range for a single reading. The thick blue stretch on the goal line is the likely goal window, with a tick at the most likely date. The thin dashed line is a plain straight line at today's pace, shown for comparison.
- **Chart reading**: drag across the chart on a phone, hover on a laptop, or focus it and use the left and right arrow keys (Shift for a week at a time).
- **Goal date**: 2,000 simulated futures. The window is the 10th to 90th percentile of when the trend first reaches your goal.
- **BMI**: WHO cut-offs, or Asia-Pacific cut-offs in Settings. It is a screen, not a diagnosis.
- **Waist-to-height**: waist divided by height. Under 0.4 low, 0.4 to 0.49 healthy, 0.5 to 0.59 increased risk, 0.6 and above high risk (NICE bands for adults).
- **Waist-to-hip**: waist divided by hip. The WHO flags above 0.85 for women and above 0.90 for men. Pick yours on Today or in Settings.
- Both ratios use the same navel-level waist. A tape error of half an inch moves waist-to-height by about 0.0075, so average two or three readings.
- The chart draws the straight line (today's pace, unchanged) only when it sits visibly apart from the forecast, which flattens as pace usually fades.

## Try it with fake data

Open the app with `#demo` on the end of the URL. Nothing is saved in that mode.

## Files

- `index.html`, `style.css`: shell and look
- `fonts/`: Figtree, the app font, stored here so the app works offline and loads nothing from other sites (SIL Open Font License, see `fonts/OFL-Figtree.txt`). The रूप logo is drawn from Rozha One (`fonts/OFL-RozhaOne.txt`).
- `model.js`: Kalman filter, forecast, simulation, back-test (runs in Node too)
- `stats.js`: turns readings into everything the screens show (runs in Node too)
- `charts.js`: charts
- `app.js`: storage, import/export, sync, screens (including the Logs tab)
- `lib/xlsx.full.min.js`: SheetJS 0.18.5, bundled so no third-party script loads
- `sw.js`, `manifest.webmanifest`, `icons/`: offline and home screen install
