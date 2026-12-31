# Pub Quiz Cards

A mobile-first Trivial Pursuit–style trivia card web app built for phones and tablets, powered by text-only questions extracted from *Collins Pub Quiz*.

## Features

- **9,218 Text-Only Questions** across **9 categories** (*Pot Luck*, *Geography & Places*, *History & Royalty*, *Science & Nature*, *Film, TV & Music*, *Books, Art & Language*, *Sport & Games*, *Food, Drink & Everyday*, and *Quirky & Specials*)
- **Difficulty Filters**: Play **All**, **Easy**, **Medium**, or **Hard**
- **Solo & Host Modes**:
  - **Solo (Tap)**: Answers stay hidden behind a **Show Answer** button
  - **Host (Always)**: Answers appear immediately at the bottom of the card for reading aloud
- **Asked History Tracking**: Remembers which questions have been asked in `localStorage` so new rounds prioritize unseen cards (with a **Reset Asked History** option in Settings)
- **Phone-First Controls**: Large touch targets, **Previous** / **Next** bottom bar, swipe left/right on cards, and keyboard arrow support
- **Appearance & Readability**: **System / Light / Dark** theme and **Normal / Large / Extra Large** text size
- **Offline PWA**: Includes a web app manifest and Service Worker so it can be added to a phone's Home Screen and used offline

## Project Structure

- `index.html`, `styles.css`, `app.js` — Static web app (no build step required)
- `data/questions.json` — Extracted question dataset
- `manifest.webmanifest`, `sw.js`, `icon-192.png`, `icon-512.png` — PWA manifest, icons, and offline Service Worker
- `scripts/extract_quiz.py` — Python script to extract text-only Q&As from the source `.epub`

## Running Locally

Serve the directory over HTTP (required for `fetch("data/questions.json")` and the Service Worker):

```bash
python3 -m http.server 8799
```

Then open `http://localhost:8799` in your browser.

## Re-generating Questions (Optional)

Place the `.epub` file in the project root and run:

```bash
python3 scripts/extract_quiz.py
```
