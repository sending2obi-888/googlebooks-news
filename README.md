# Googlebooks News

A Google News-inspired web application that aggregates, sorts, and filters breaking news articles, OS updates, hardware launches, and hands-on reviews about **Googlebooks**.

## Live Demo

- **Public Web App (GitHub Pages)**: https://sending2obi-888.github.io/googlebooks-news/

## Features

- **Google News Material 3 Experience**: Responsive mobile and desktop layout with section pill navigation (`For you`, `Headlines`, `OS & Updates`, `Hardware`, `Reviews`), lead hero cards, right-thumbnail story cards, `See more` **Full Coverage** perspective clusters, `⋮` story action sheets, `Following` topic/bookmark manager, `Newsstand` publisher directory, and an interactive `Listen` Web Speech audio briefing player.
- **Multi-Keyword Filtering**: Live search with highlighted matches, pinned multi-keyword filter chips, `Match: ANY / ALL` toggle, `-exclude` negative keywords, and quick-filter keyword pills (`December Update`, `Caps Lock`, `OLED`, `Acer`, `Lenovo`, `ASUS`, `Dell XPS`, `Chrome 158`, `Virtual Desks`, `Gemini AI`, `Detachable`, `Googlebook OS`).
- **Sorting & Time Ranges**: Sort by `Newest first`, `Most relevant`, `Most coverage`, `Oldest first`, or `Publisher A–Z`, and filter by `Any time`, `Past 3 days`, `Past 7 days`, or `Past 30 days`.
- **Live RSS Aggregation**: Includes a zero-dependency Node.js backend (`server.js`) that fetches and deduplicates live Google News RSS feeds (`/api/news`), plus a client-side RSS fallback for static GitHub Pages hosting.

## Local Development

```bash
npm start
```

Runs the local HTTP + live RSS aggregator server on port `3000`.
