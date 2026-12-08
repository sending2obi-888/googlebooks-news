# Googlebooks News

A Google News-inspired web application that aggregates, sorts, and filters breaking news articles, **Reddit community threads (`r/Googlebook`, `r/Android`, `r/chromeos`)**, OS updates, hardware launches, and hands-on reviews about **Googlebooks**.

## Live Demo

- **Public Web App (GitHub Pages)**: https://sending2obi-888.github.io/googlebooks-news/

## Features

- **Google News Material 3 Experience**: Responsive mobile and desktop layout with section pill navigation (`For you`, `Headlines`, `Reddit`, `OS & Updates`, `Hardware`, `Reviews`), lead hero cards, right-thumbnail story cards, `See more` **Full Coverage** perspective clusters, `⋮` story action sheets, `Following` topic/bookmark manager, `Newsstand` publisher directory, and an interactive `Listen` Web Speech audio briefing player.
- **Live News & Reddit Aggregation**: Pulls live Google News RSS articles alongside real-time Reddit posts from `r/Googlebook` and cross-Reddit Googlebooks discussions (both via the Node.js `/api/news` server endpoint and directly in the browser on GitHub Pages).
- **Multi-Keyword Filtering**: Live search with highlighted matches, pinned multi-keyword filter chips, `Match: ANY / ALL` toggle, `-exclude` negative keywords, and quick-filter keyword pills (`Reddit`, `December Update`, `Caps Lock`, `OLED`, `Acer`, `Lenovo`, `ASUS`, `Dell XPS`, `Chrome 158`, `Virtual Desks`, `Gemini AI`, `Detachable`, `Googlebook OS`).
- **Sorting & Time Ranges**: Sort by `Newest first`, `Most relevant`, `Most coverage`, `Oldest first`, or `Publisher A–Z`, and filter by `Any time`, `Past 3 days`, `Past 7 days`, or `Past 30 days`.

## Local Development

```bash
npm start
```

Runs the local HTTP + live News & Reddit RSS aggregator server on port `3000`.
