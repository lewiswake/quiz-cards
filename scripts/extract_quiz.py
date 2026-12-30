#!/usr/bin/env python3
"""Extract text-only trivia questions and answers from the Collins Pub Quiz EPUB."""

import html
import json
import re
import zipfile
from collections import Counter
from pathlib import Path

EPUB_PATH = Path("/Users/lw75/Desktop/quiz/Collins_Pub_Quiz_Challenge_yourself_-_Collins_Puzzles.epub")
OUT_PATH = Path("/Users/lw75/Desktop/quiz/data/questions.json")

CATEGORY_RULES = [
    ("Pot Luck", lambda t: t == "Pot Luck"),
    ("Geography & Places", lambda t: t in {
        "Geography", "Canada", "China", "Devon & Cornwall", "India",
        "The Middle East", "The Netherlands", "Wales", "Creeks",
        "Eighth Wonders of the World", "City In The Name",
    }),
    ("History & Royalty", lambda t: t in {
        "History", "Ancient Cities", "Ancient Greece", "Normans", "The Vikings",
        "Treaties", "Industrial Revolution", "Historical Speeches", "Kings",
        "Queens", "Royal Palaces", "Assassins", "Government", "Greatest Britons",
        "Protests & Protesters", "2000s", "2010s",
    }),
    ("Science & Nature", lambda t: t in {
        "Science", "Archaeology", "Bones", "Diseases", "Elephants", "Energy",
        "Extinct Animals", "Frogs & Toads", "Geology", "Injury & Illness",
        "Insects", "Mechanics", "Meteorology", "Nature", "Ornithology",
        "Penguins", "Plagues & Pandemics", "Precious Stones & Metals",
        "Under The Sea", "Waste Products", "Gold", "Silver", "Bronze",
    }),
    ("Film, TV & Music", lambda t: t in {
        "Film", "Film Directors", "Film Quotes", "Pixar", "Remakes",
        "The Film From The Cast", "Television", "Red Dwarf", "Reeves & Mortimer",
        "South Park", "Music", "Bohemian Rhapsody", "Country Music", "Musicals",
        "R&B and Soul Singers", "Song Lyrics", "Second Job Musicians",
        "Self-Critical Musicians", "Two-Hit Wonders", "Radio DJs", "Podcasts",
        "Streamers and YouTubers", "Viral Stars", "Social Networks",
        "Richard Madeley Quotes",
    }),
    ("Books, Art & Language", lambda t: t in {
        "Literature", "Crime Fiction", "Fairytales", "Fan Fiction",
        "Nobel Author Anagrams", "Plays & Playwrights", "Second-Job Authors",
        "Theatre and Theatres", "Pantomime", "Art", "Language", "Anagrams",
        "All Five Vowels", "Aptonyms", "Cockney Rhyming Slang",
        "I Before E, Except After C", "Idioms", "-Ing",
        "Missing Words And Letters", "Not Found in Mackerel",
        "One Letter Different", "Palindromes", "Suffixes", "ZZ", "DD",
        "Misnomers", "Banned", "Plagiarism",
    }),
    ("Sport & Games", lambda t: t in {
        "Sport", "Athletics", "Chess", "Cue Sports", "Multi-Sport Stars",
        "Sporting Controversy", "Sporting One-Hit Wonders", "Swimming",
        "The Paralympics", "Winter Sports", "Women In Sport", "eSports",
        "World Records",
    }),
    ("Food, Drink & Everyday", lambda t: t in {
        "Food & Drink", "Food and Drink", "Eponymous Food and Drink",
        "Hot Drinks", "Restaurants", "Salad", "TV Chefs", "Supermarkets",
        "The High Street", "Currency", "Fashion", "Children’s Toys",
        "Day to Day Life", "Marriage", "Traditions", "Public Holidays",
        "Easter", "Spring", "Summer", "Autumn", "Winter", "Monday", "Tuesday",
        "Wednesday", "Thursday", "Friday", "Saturday", "Sunday", "Fast Cars",
        "Advertisements",
    }),
]


def categorize(topic: str) -> str:
    for name, matcher in CATEGORY_RULES:
        if matcher(topic):
            return name
    return "Quirky & Specials"


def clean_html_text(raw: str) -> str:
    # Remove the leading question number inside <strong>1</strong><span class="sp1"/>
    raw = re.sub(r"^\s*<strong>\d+</strong>\s*(?:<span[^>]*/>|<span[^>]*></span>)?", "", raw)
    # Replace tags with nothing (preserve inline spacing)
    text = re.sub(r"<[^>]+>", "", raw)
    text = html.unescape(text)
    text = re.sub(r"\s+", " ", text).strip()
    return text


def extract() -> None:
    z = zipfile.ZipFile(EPUB_PATH)
    ans_files = sorted(
        [n for n in z.namelist() if re.search(r"Chapter_\d+a\.xhtml$", n)],
        key=lambda s: int(re.search(r"Chapter_(\d+)a", s).group(1)),
    )

    current_diff = "Easy"
    questions = []
    skipped_image_quizzes = 0
    cat_counts = Counter()

    for f in ans_files:
        txt = z.read(f).decode("utf-8", errors="ignore")

        m_h1 = re.search(r"<h1[^>]*>(.*?)</h1>", txt, re.S)
        if m_h1:
            h1 = re.sub(r"<[^>]+>", "", m_h1.group(1)).strip()
            if "Easy" in h1:
                current_diff = "Easy"
            elif "Medium" in h1:
                current_diff = "Medium"
            elif "Hard" in h1:
                current_diff = "Hard"

        if "<img" in txt:
            skipped_image_quizzes += 1
            continue

        quiz_num = int(re.search(r"Chapter_(\d+)a", f).group(1))
        m_title = re.search(r"<title>(.*?)</title>", txt)
        full_title = html.unescape(m_title.group(1)).strip() if m_title else f"Quiz {quiz_num}"
        topic = full_title.split("–", 1)[1].strip() if "–" in full_title else full_title
        category = categorize(topic)

        # Match each question paragraph followed by its answer paragraph
        pattern = re.compile(
            r'<p class="list-q1?">(.*?)</p>\s*<p class="list-a">(.*?)</p>',
            re.S,
        )
        matches = pattern.findall(txt)
        for idx, (q_raw, a_raw) in enumerate(matches, start=1):
            q = clean_html_text(q_raw)
            a = clean_html_text(a_raw)
            if not q or not a:
                continue
            questions.append({
                "id": f"{quiz_num}-{idx}",
                "q": q,
                "a": a,
                "c": category,
                "t": topic,
                "d": current_diff,
            })
            cat_counts[category] += 1

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(questions, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    size_kb = OUT_PATH.stat().st_size / 1024
    print(f"Extracted {len(questions)} questions from {len(ans_files) - skipped_image_quizzes} quizzes "
          f"(skipped {skipped_image_quizzes} image quizzes).")
    print(f"Output: {OUT_PATH} ({size_kb:.1f} KB)")
    print("Category breakdown:")
    for cat, count in cat_counts.most_common():
        print(f"  {cat:24s} {count}")


if __name__ == "__main__":
    extract()
