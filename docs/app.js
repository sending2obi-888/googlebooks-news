(function () {
  'use strict';

  // Custom image mapping hook (supports both relative URLs on localhost server and embedded data URIs in standalone artifact)
  const IMAGE_MAP = window.GOOGLEBOOKS_EMBEDDED_IMAGES || {};
  function resolveImage(filename) {
    if (IMAGE_MAP[filename]) return IMAGE_MAP[filename];
    return 'images/' + filename;
  }

  // Authentic publisher color badges & monograms (matching Google News publisher favicons)
  const PUBLISHER_STYLES = {
    'The Guardian': { bg: '#052962', label: 'G' },
    'The Verge': { bg: '#e11d48', label: 'V' },
    'Ars Technica': { bg: '#ea580c', label: 'A' },
    '9to5Google': { bg: '#1a73e8', label: '9' },
    'Chrome Unboxed': { bg: '#2563eb', label: 'CU' },
    'PCMag': { bg: '#dc2626', label: 'PC' },
    'PCMag Australia': { bg: '#dc2626', label: 'PC' },
    'Engadget': { bg: '#0f172a', label: 'E' },
    'ExtremeTech': { bg: '#0284c7', label: 'ET' },
    'MakeUseOf': { bg: '#b91c1c', label: 'M' },
    'Android Authority': { bg: '#16a34a', label: 'AA' },
    'Android Central': { bg: '#15803d', label: 'AC' },
    'Android Police': { bg: '#1e293b', label: 'AP' },
    'blog.google': { bg: '#4285f4', label: 'G' },
    'TechCrunch': { bg: '#059669', label: 'TC' },
    'Fast Company': { bg: '#111827', label: 'FC' },
    'Notebookcheck': { bg: '#991b1b', label: 'NB' },
    'CNET': { bg: '#dc2626', label: 'C' },
    'ZDNET': { bg: '#1d4ed8', label: 'ZD' },
    'Thurrott.com': { bg: '#4338ca', label: 'T' },
    'Book Riot': { bg: '#7c3aed', label: 'BR' },
    'MLQ.ai': { bg: '#0d9488', label: 'M' },
    '91Mobiles': { bg: '#ea580c', label: '91' },
    'WinBuzzer': { bg: '#2563eb', label: 'W' },
    'TweakTown': { bg: '#0369a1', label: 'TT' },
    'RTINGS.com': { bg: '#b91c1c', label: 'R' }
  };

  const QUICK_KEYWORDS = [
    'Reddit',
    'December Update',
    'Caps Lock',
    'OLED',
    'Acer',
    'Lenovo',
    'ASUS',
    'Dell XPS',
    'Chrome 158',
    'Virtual Desks',
    'Gemini AI',
    'Detachable',
    'Googlebook OS'
  ];

  const SECTION_META = {
    for_you: { title: 'Top stories', subtitle: 'Personalized mix of breaking Googlebooks news & Reddit threads' },
    headlines: { title: 'Headlines', subtitle: 'Major multi-source Googlebooks developments' },
    reddit: { title: 'Reddit Discussions', subtitle: 'Live community threads from r/Googlebook, r/Android & r/chromeos' },
    os: { title: 'Googlebook OS & Updates', subtitle: 'System builds, Chrome 158, Virtual Desks & key remapping' },
    hardware: { title: 'Googlebook Hardware', subtitle: 'Acer, ASUS, Lenovo Duet, Dell XPS & OLED convertibles' },
    reviews: { title: 'Reviews & Analysis', subtitle: 'Hands-on laptop benchmarks and long-term testing' },
    google_books: { title: 'Google Books & AI', subtitle: 'Library digitization, publishing & brand overlap' }
  };

  function loadStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function saveStorage(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (_) {}
  }

  const state = {
    articles: Array.isArray(window.GOOGLEBOOKS_SEED_ARTICLES)
      ? window.GOOGLEBOOKS_SEED_ARTICLES.slice()
      : [],
    navTab: 'home', // 'home' | 'following' | 'newsstand' | 'listen'
    section: 'for_you',
    liveQuery: '',
    pinnedKeywords: [],
    matchMode: 'ANY', // 'ANY' | 'ALL'
    sortBy: 'newest', // 'newest' | 'relevance' | 'coverage' | 'oldest' | 'source_az'
    timeRange: 'all', // 'all' | '72h' | '7d' | '30d'
    publisherFilter: '',
    includeGoogleBooksInForYou: loadStorage('gb_include_gbooks', false),
    followedKeywords: loadStorage('gb_followed_kw', ['Googlebook OS', 'December Update', 'Caps Lock', 'Lenovo', 'OLED']),
    savedIds: loadStorage('gb_saved_ids', []),
    hiddenSources: loadStorage('gb_hidden_sources', []),
    darkMode: loadStorage('gb_dark_mode', false),
    isLiveSynced: false,
    listen: {
      active: false,
      playing: false,
      queue: [],
      index: 0,
      speed: 1,
      timer: null
    }
  };

  // Apply persisted or host theme
  function applyTheme(isDark) {
    state.darkMode = Boolean(isDark);
    document.documentElement.classList.toggle('dark', state.darkMode);
    saveStorage('gb_dark_mode', state.darkMode);
  }

  if (document.documentElement.classList.contains('dark')) {
    state.darkMode = true;
  } else {
    applyTheme(state.darkMode);
  }

  // Reference timestamp anchored to newest article or current time so relative ages are accurate
  function getReferenceNow() {
    const now = Date.now();
    let maxTs = 0;
    for (let i = 0; i < state.articles.length; i++) {
      if (state.articles[i].timestamp > maxTs) maxTs = state.articles[i].timestamp;
    }
    return Math.max(now, maxTs + 30 * 60 * 1000);
  }

  function formatRelativeTime(ts) {
    const ref = getReferenceNow();
    const diffSec = Math.max(60, Math.floor((ref - ts) / 1000));
    if (diffSec < 3600) {
      const mins = Math.max(1, Math.floor(diffSec / 60));
      return mins + (mins === 1 ? ' minute ago' : ' minutes ago');
    }
    if (diffSec < 86400) {
      const hrs = Math.floor(diffSec / 3600);
      return hrs + (hrs === 1 ? ' hour ago' : ' hours ago');
    }
    const days = Math.floor(diffSec / 86400);
    if (days < 30) {
      return days + (days === 1 ? ' day ago' : ' days ago');
    }
    const months = Math.floor(days / 30);
    if (months < 12) {
      return months + (months === 1 ? ' month ago' : ' months ago');
    }
    const d = new Date(ts);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  function getPublisherStyle(source) {
    if (String(source || '').startsWith('Reddit')) {
      return { bg: '#ff4500', label: 'r/' };
    }
    if (PUBLISHER_STYLES[source]) return PUBLISHER_STYLES[source];
    let hash = 0;
    for (let i = 0; i < source.length; i++) {
      hash = source.charCodeAt(i) + ((hash << 5) - hash);
    }
    const palette = ['#1d4ed8', '#0f766e', '#b45309', '#be123c', '#4338ca', '#15803d', '#334155'];
    const bg = palette[Math.abs(hash) % palette.length];
    const clean = source.replace(/^www\./i, '').trim();
    const label = clean.slice(0, 1).toUpperCase() || 'N';
    return { bg, label };
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function escapeRegExp(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  // Extract positive and negative terms from liveQuery + pinnedKeywords
  function getActiveHighlightTerms() {
    const terms = [];
    state.pinnedKeywords.forEach((kw) => {
      const trimmed = kw.trim();
      if (trimmed && !trimmed.startsWith('-')) terms.push(trimmed);
    });
    const rawTokens = state.liveQuery.trim().match(/"[^"]+"|\S+/g) || [];
    rawTokens.forEach((tok) => {
      const cleaned = tok.replace(/^"|"$/g, '').trim();
      if (cleaned && !cleaned.startsWith('-') && cleaned.length >= 2) {
        terms.push(cleaned);
      }
    });
    return Array.from(new Set(terms));
  }

  function highlightText(text) {
    const safe = escapeHtml(text);
    const terms = getActiveHighlightTerms();
    if (!terms.length) return safe;
    const sorted = terms.slice().sort((a, b) => b.length - a.length);
    const pattern = new RegExp('(' + sorted.map(escapeRegExp).join('|') + ')', 'gi');
    return safe.replace(pattern, '<mark class="kw-hit">$1</mark>');
  }

  function isArticleInScope(a) {
    if (state.hiddenSources.includes(a.source)) return false;
    if (!state.includeGoogleBooksInForYou && a.category === 'google_books') return false;
    return true;
  }

  function getClusterCounts() {
    const counts = {};
    state.articles.forEach((a) => {
      if (!isArticleInScope(a)) return;
      counts[a.clusterId] = (counts[a.clusterId] || 0) + 1;
    });
    return counts;
  }

  function matchesSingleKeyword(article, keyword) {
    const kw = keyword.toLowerCase().trim();
    if (!kw) return true;
    const haystack = (
      article.title + ' ' +
      article.summary + ' ' +
      article.source + ' ' +
      (article.author || '') + ' ' +
      (article.subreddit || '') + ' ' +
      (article.tags || []).join(' ') + ' ' +
      (article.clusterTitle || '')
    ).toLowerCase();
    if (kw.startsWith('-') && kw.length > 1) {
      return !haystack.includes(kw.slice(1));
    }
    return haystack.includes(kw);
  }

  function computeKeywordScore(article) {
    let score = article.relevance || 80;
    const terms = getActiveHighlightTerms();
    const titleLower = article.title.toLowerCase();
    const tagsLower = (article.tags || []).join(' ').toLowerCase();
    const sourceLower = article.source.toLowerCase();
    terms.forEach((term) => {
      const tl = term.toLowerCase();
      if (titleLower.includes(tl)) score += 25;
      if (tagsLower.includes(tl)) score += 18;
      if (sourceLower.includes(tl)) score += 15;
    });
    return score;
  }

  function getFilteredAndSortedArticles() {
    const refNow = getReferenceNow();
    const clusterCounts = getClusterCounts();

    const list = state.articles.filter((a) => {
      if (!isArticleInScope(a)) return false;

      // Publisher filter
      if (state.publisherFilter && a.source !== state.publisherFilter) return false;

      // Section filter (when on Home tab)
      if (state.navTab === 'home') {
        if (state.section === 'for_you') {
          // All in-scope Googlebooks news & Reddit threads
        } else if (state.section === 'reddit') {
          if (!a.isReddit && !String(a.source || '').startsWith('Reddit')) return false;
        } else if (state.section === 'headlines') {
          if (a.isReddit) return false;
          if ((a.relevance || 80) < 82 && (clusterCounts[a.clusterId] || 1) < 2) return false;
        } else if (a.category !== state.section) {
          return false;
        }
      }

      // Time range filter
      if (state.timeRange !== 'all') {
        const ageMs = refNow - a.timestamp;
        if (state.timeRange === '72h' && ageMs > 72 * 3600 * 1000) return false;
        if (state.timeRange === '7d' && ageMs > 7 * 86400 * 1000) return false;
        if (state.timeRange === '30d' && ageMs > 30 * 86400 * 1000) return false;
      }

      // Pinned keyword chips
      if (state.pinnedKeywords.length > 0) {
        const negs = state.pinnedKeywords.filter((k) => k.trim().startsWith('-'));
        const pos = state.pinnedKeywords.filter((k) => !k.trim().startsWith('-'));
        for (let i = 0; i < negs.length; i++) {
          if (!matchesSingleKeyword(a, negs[i])) return false;
        }
        if (pos.length > 0) {
          if (state.matchMode === 'ALL') {
            if (!pos.every((k) => matchesSingleKeyword(a, k))) return false;
          } else {
            if (!pos.some((k) => matchesSingleKeyword(a, k))) return false;
          }
        }
      }

      // Live search input tokens (AND across tokens, supporting quoted phrases & -exclude)
      if (state.liveQuery.trim()) {
        const tokens = state.liveQuery.trim().match(/"[^"]+"|-?"[^"]+"|\S+/g) || [];
        for (let i = 0; i < tokens.length; i++) {
          let tok = tokens[i];
          let isNeg = false;
          if (tok.startsWith('-')) {
            isNeg = true;
            tok = tok.slice(1);
          }
          tok = tok.replace(/^"|"$/g, '').trim();
          if (!tok) continue;
          if (!matchesSingleKeyword(a, isNeg ? '-' + tok : tok)) return false;
        }
      }

      return true;
    });

    // Sort articles
    list.sort((a, b) => {
      if (state.sortBy === 'oldest') {
        return a.timestamp - b.timestamp;
      }
      if (state.sortBy === 'relevance') {
        const diff = computeKeywordScore(b) - computeKeywordScore(a);
        return diff !== 0 ? diff : b.timestamp - a.timestamp;
      }
      if (state.sortBy === 'coverage') {
        const cDiff = (clusterCounts[b.clusterId] || 1) - (clusterCounts[a.clusterId] || 1);
        return cDiff !== 0 ? cDiff : b.timestamp - a.timestamp;
      }
      if (state.sortBy === 'source_az') {
        const sDiff = a.source.localeCompare(b.source);
        return sDiff !== 0 ? sDiff : b.timestamp - a.timestamp;
      }
      // Default: newest first
      return b.timestamp - a.timestamp;
    });

    return list;
  }

  // Full Coverage SVG Icon (matches blue Google News icon inside "[ See more ]" pill in screenshot)
  const FULL_COVERAGE_SVG =
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    '<rect x="3" y="4" width="14" height="14" rx="2"></rect>' +
    '<line x1="7" y1="8" x2="13" y2="8"></line>' +
    '<line x1="7" y1="12" x2="13" y2="12"></line>' +
    '<path d="M7 21h12a2 2 0 0 0 2-2V7"></path>' +
    '</svg>';

  const DOTS_SVG =
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">' +
    '<circle cx="12" cy="5" r="1.8"></circle>' +
    '<circle cx="12" cy="12" r="1.8"></circle>' +
    '<circle cx="12" cy="19" r="1.8"></circle>' +
    '</svg>';

  function renderStoryCard(article, isHero, clusterCounts) {
    const pub = getPublisherStyle(article.source);
    const isSaved = state.savedIds.includes(article.id);
    const clusterSize = clusterCounts[article.clusterId] || 1;
    const hasActiveKeyword = getActiveHighlightTerms().length > 0;
    const savedBadge = isSaved ? ' &bull; <span style="color:var(--gn-blue);font-weight:600;">Saved</span>' : '';

    const authorSpan = article.author
      ? ' <span style="color:var(--gn-text-muted);font-weight:400;">&bull; ' + highlightText(article.author) + '</span>'
      : '';

    const pubRowHtml =
      '<div class="gn-pub-row">' +
      '<span class="gn-pub-icon" style="background-color:' + pub.bg + ';">' + escapeHtml(pub.label) + '</span>' +
      '<span class="gn-pub-name">' + highlightText(article.source) + authorSpan + '</span>' +
      '</div>';

    const footerHtml =
      '<div class="gn-card-footer">' +
      '<span class="gn-time-meta">' + escapeHtml(formatRelativeTime(article.timestamp)) + savedBadge + '</span>' +
      '<div class="gn-card-actions">' +
      '<button type="button" class="gn-seemore-btn" data-action="coverage" data-id="' + escapeHtml(article.id) + '" title="Full coverage (' + clusterSize + ' related stories)">' +
      FULL_COVERAGE_SVG +
      '<span>See more</span>' +
      '</button>' +
      '<button type="button" class="gn-more-dots-btn" data-action="menu" data-id="' + escapeHtml(article.id) + '" aria-label="More options for story">' +
      DOTS_SVG +
      '</button>' +
      '</div>' +
      '</div>';

    if (isHero) {
      return (
        '<article class="gn-story-card gn-hero-card" data-article-id="' + escapeHtml(article.id) + '">' +
        '<div class="gn-hero-img-wrap" data-action="open" data-id="' + escapeHtml(article.id) + '">' +
        '<img src="' + escapeHtml(resolveImage(article.image)) + '" alt="' + escapeHtml(article.title) + '" loading="eager" />' +
        '</div>' +
        pubRowHtml +
        '<h3 class="gn-hero-headline" data-action="open" data-id="' + escapeHtml(article.id) + '">' +
        highlightText(article.title) +
        '</h3>' +
        '<p class="gn-snippet">' + highlightText(article.summary) + '</p>' +
        footerHtml +
        '</article>'
      );
    }

    const snippetHtml = (hasActiveKeyword || article.isReddit)
      ? '<p class="gn-snippet">' + highlightText(article.summary) + '</p>'
      : '';

    return (
      '<article class="gn-story-card" data-article-id="' + escapeHtml(article.id) + '">' +
      '<div class="gn-compact-body" data-action="open" data-id="' + escapeHtml(article.id) + '">' +
      '<div class="gn-compact-text">' +
      pubRowHtml +
      '<h3 class="gn-compact-headline">' + highlightText(article.title) + '</h3>' +
      snippetHtml +
      '</div>' +
      '<div class="gn-thumb-wrap">' +
      '<img src="' + escapeHtml(resolveImage(article.image)) + '" alt="' + escapeHtml(article.title) + '" loading="lazy" />' +
      '</div>' +
      '</div>' +
      footerHtml +
      '</article>'
    );
  }

  function renderQuickKeywords() {
    const container = document.getElementById('quick-keywords-row');
    let html = '<span class="gn-kw-label">Keywords:</span>';
    QUICK_KEYWORDS.forEach((kw) => {
      const selected = state.pinnedKeywords.some((p) => p.toLowerCase() === kw.toLowerCase());
      html +=
        '<button type="button" class="gn-kw-chip' + (selected ? ' selected' : '') + '" data-kw="' + escapeHtml(kw) + '">' +
        (selected ? '&check; ' : '') + escapeHtml(kw) +
        '</button>';
    });
    container.innerHTML = html;
  }

  function renderActiveFiltersBar() {
    const bar = document.getElementById('active-filters-bar');
    const hasFilters =
      state.pinnedKeywords.length > 0 ||
      state.liveQuery.trim() !== '' ||
      state.publisherFilter !== '' ||
      state.timeRange !== 'all' ||
      state.sortBy !== 'newest';

    if (!hasFilters) {
      bar.hidden = true;
      bar.innerHTML = '';
      return;
    }

    bar.hidden = false;
    let html = '';

    if (state.pinnedKeywords.length >= 2) {
      html +=
        '<button type="button" id="btn-toggle-match" class="gn-match-toggle" title="Switch between matching ANY or ALL pinned keywords">' +
        'Match: ' + state.matchMode +
        '</button>';
    }

    state.pinnedKeywords.forEach((kw) => {
      const isFollowed = state.followedKeywords.some((f) => f.toLowerCase() === kw.toLowerCase());
      html +=
        '<span class="gn-kw-chip selected">' +
        '<span>' + escapeHtml(kw) + '</span>' +
        (!kw.startsWith('-')
          ? '<button type="button" data-follow-kw="' + escapeHtml(kw) + '" style="border:none;background:transparent;color:inherit;cursor:pointer;padding:0 2px;font-size:12px;" title="' + (isFollowed ? 'Following topic' : 'Follow topic') + '">' + (isFollowed ? '&#9733;' : '&#9734;') + '</button>'
          : '') +
        '<button type="button" data-remove-kw="' + escapeHtml(kw) + '" style="border:none;background:transparent;color:inherit;cursor:pointer;padding:0 2px;font-weight:700;" aria-label="Remove keyword ' + escapeHtml(kw) + '">&times;</button>' +
        '</span>';
    });

    if (state.publisherFilter) {
      html +=
        '<span class="gn-kw-chip selected">' +
        '<span>Source: ' + escapeHtml(state.publisherFilter) + '</span>' +
        '<button type="button" id="btn-clear-pub" style="border:none;background:transparent;color:inherit;cursor:pointer;padding:0 2px;font-weight:700;">&times;</button>' +
        '</span>';
    }

    if (state.liveQuery.trim() && !state.pinnedKeywords.includes(state.liveQuery.trim())) {
      const q = state.liveQuery.trim();
      const isFollowed = state.followedKeywords.some((f) => f.toLowerCase() === q.toLowerCase());
      html +=
        '<button type="button" class="gn-kw-chip" data-follow-kw="' + escapeHtml(q) + '" title="Save keyword to Following">' +
        (isFollowed ? '&#9733; Following "' : '&#9734; Follow "') + escapeHtml(q) + '"' +
        '</button>';
    }

    html += '<button type="button" id="btn-reset-all" class="gn-reset-btn">Clear all</button>';
    bar.innerHTML = html;
  }

  function renderSidebar() {
    const clusterContainer = document.getElementById('sidebar-clusters');
    const pubContainer = document.getElementById('sidebar-publishers');
    if (!clusterContainer || !pubContainer) return;

    // Group clusters
    const clusters = {};
    const pubs = {};
    state.articles.forEach((a) => {
      if (!isArticleInScope(a)) return;
      if (!clusters[a.clusterId]) {
        clusters[a.clusterId] = { id: a.clusterId, title: a.clusterTitle, count: 0, sampleId: a.id };
      }
      clusters[a.clusterId].count++;
      pubs[a.source] = (pubs[a.source] || 0) + 1;
    });

    const sortedClusters = Object.values(clusters).sort((a, b) => b.count - a.count).slice(0, 6);
    clusterContainer.innerHTML = sortedClusters
      .map(
        (c) =>
          '<button type="button" class="gn-cluster-item" data-open-cluster="' + escapeHtml(c.id) + '">' +
          '<span class="gn-cluster-name">' + escapeHtml(c.title) + '</span>' +
          '<span class="gn-cluster-count">' + c.count + '</span>' +
          '</button>'
      )
      .join('');

    const sortedPubs = Object.entries(pubs)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 7);

    pubContainer.innerHTML = sortedPubs
      .map(([name, count]) => {
        const st = getPublisherStyle(name);
        const active = state.publisherFilter === name;
        return (
          '<button type="button" class="gn-cluster-item" data-filter-pub="' + escapeHtml(name) + '" style="' + (active ? 'background-color:var(--gn-pill-active);' : '') + '">' +
          '<span style="display:inline-flex;align-items:center;gap:8px;min-width:0;">' +
          '<span class="gn-pub-icon" style="background-color:' + st.bg + ';">' + escapeHtml(st.label) + '</span>' +
          '<span class="gn-cluster-name" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + escapeHtml(name) + '</span>' +
          '</span>' +
          '<span class="gn-cluster-count">' + count + '</span>' +
          '</button>'
        );
      })
      .join('');
  }

  function renderHomeFeed() {
    document.getElementById('category-tabs-wrap').hidden = false;
    document.getElementById('controls-shell').hidden = false;

    const meta = SECTION_META[state.section] || SECTION_META.for_you;
    const headingText = state.publisherFilter
      ? state.publisherFilter
      : meta.title;
    document.getElementById('section-heading-text').textContent = headingText;

    const articles = getFilteredAndSortedArticles();
    const countLabel = document.getElementById('article-count-label');
    countLabel.textContent =
      articles.length + (articles.length === 1 ? ' story' : ' stories') +
      (state.isLiveSynced ? ' · Live' : '');

    const listEl = document.getElementById('story-list');
    if (articles.length === 0) {
      listEl.innerHTML =
        '<div class="gn-empty-state">' +
        '<p style="font-size:17px;font-weight:600;color:var(--gn-text-primary);margin:0 0 6px;">No matching Googlebooks articles</p>' +
        '<p style="font-size:13.5px;margin:0 0 16px;">Try broadening your keyword filters, switching sections, or resetting the time range.</p>' +
        '<button type="button" id="btn-empty-reset" class="gn-primary-cta">Reset filters</button>' +
        '</div>';
      const resetBtn = document.getElementById('btn-empty-reset');
      if (resetBtn) resetBtn.addEventListener('click', resetAllFilters);
      return;
    }

    const clusterCounts = getClusterCounts();
    listEl.innerHTML = articles
      .map((article, index) => renderStoryCard(article, index === 0, clusterCounts))
      .join('');
  }

  function renderFollowingView() {
    document.getElementById('category-tabs-wrap').hidden = true;
    document.getElementById('controls-shell').hidden = true;
    document.getElementById('section-heading-text').textContent = 'Following';

    const savedArticles = state.articles.filter((a) => state.savedIds.includes(a.id));
    document.getElementById('article-count-label').textContent =
      state.followedKeywords.length + ' topics · ' + savedArticles.length + ' saved';

    const clusterCounts = getClusterCounts();
    let html = '<div style="padding:8px 16px 16px;">';

    // Followed Keyword Topics
    html +=
      '<div style="margin-bottom:20px;">' +
      '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">' +
      '<h3 style="margin:0;font-size:15px;font-weight:600;">Followed keyword filters</h3>' +
      '<span style="font-size:12px;color:var(--gn-text-muted);">Tap a topic to filter feed</span>' +
      '</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px;">';

    state.followedKeywords.forEach((kw) => {
      const count = state.articles.filter((a) => isArticleInScope(a) && matchesSingleKeyword(a, kw)).length;
      html +=
        '<div class="gn-kw-chip selected" style="padding:6px 12px;border-radius:10px;">' +
        '<span data-jump-kw="' + escapeHtml(kw) + '" style="cursor:pointer;">&#9733; ' + escapeHtml(kw) + ' (' + count + ')</span>' +
        '<button type="button" data-unfollow-kw="' + escapeHtml(kw) + '" style="border:none;background:transparent;color:inherit;cursor:pointer;font-weight:700;margin-left:4px;" title="Unfollow">&times;</button>' +
        '</div>';
    });

    html +=
      '</div>' +
      '<form id="form-add-follow" style="display:flex;gap:8px;max-width:420px;">' +
      '<input id="input-new-follow" type="text" class="gn-search-input" placeholder="Add a Googlebooks keyword to follow..." style="background:var(--gn-surface-tonal);padding:8px 14px;border-radius:999px;border:1px solid var(--gn-divider);" />' +
      '<button type="submit" class="gn-pin-btn" style="padding:8px 14px;">+ Follow</button>' +
      '</form>' +
      '</div>';

    // Hidden sources manager (if any)
    if (state.hiddenSources.length > 0) {
      html +=
        '<div style="margin-bottom:20px;padding:12px;border-radius:12px;background:var(--gn-surface-tonal);">' +
        '<div style="font-size:13px;font-weight:600;margin-bottom:8px;">Hidden publishers</div>' +
        '<div style="display:flex;flex-wrap:wrap;gap:6px;">' +
        state.hiddenSources
          .map(
            (src) =>
              '<button type="button" class="gn-kw-chip" data-unhide-src="' + escapeHtml(src) + '">' +
              'Restore ' + escapeHtml(src) + ' &times;' +
              '</button>'
          )
          .join('') +
        '</div></div>';
    }

    html += '<h3 style="margin:8px 0 4px;font-size:15px;font-weight:600;">Saved stories (' + savedArticles.length + ')</h3>';
    html += '</div>';

    if (savedArticles.length === 0) {
      html +=
        '<div class="gn-empty-state" style="padding-top:16px;">' +
        '<p style="font-size:14px;margin:0;">No saved stories yet. Tap <strong>&vellip;</strong> on any Googlebooks article to bookmark it for later.</p>' +
        '</div>';
    } else {
      html += savedArticles.map((a) => renderStoryCard(a, false, clusterCounts)).join('');
    }

    document.getElementById('story-list').innerHTML = html;

    const form = document.getElementById('form-add-follow');
    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const inp = document.getElementById('input-new-follow');
        const val = (inp.value || '').trim();
        if (!val) return;
        toggleFollowKeyword(val, true);
        inp.value = '';
        renderApp();
      });
    }
  }

  function renderNewsstandView() {
    document.getElementById('category-tabs-wrap').hidden = true;
    document.getElementById('controls-shell').hidden = true;
    document.getElementById('section-heading-text').textContent = 'Newsstand';

    const bySource = {};
    state.articles.forEach((a) => {
      if (!isArticleInScope(a)) return;
      if (!bySource[a.source]) {
        bySource[a.source] = { name: a.source, count: 0, latest: a };
      }
      bySource[a.source].count++;
      if (a.timestamp > bySource[a.source].latest.timestamp) {
        bySource[a.source].latest = a;
      }
    });

    const pubs = Object.values(bySource).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
    document.getElementById('article-count-label').textContent = pubs.length + ' publications';

    const cardsHtml = pubs
      .map((p) => {
        const st = getPublisherStyle(p.name);
        return (
          '<div class="gn-source-card" data-filter-pub="' + escapeHtml(p.name) + '">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">' +
          '<div style="display:flex;align-items:center;gap:9px;min-width:0;">' +
          '<span class="gn-pub-icon" style="width:26px;height:26px;border-radius:7px;font-size:12px;background-color:' + st.bg + ';">' + escapeHtml(st.label) + '</span>' +
          '<strong style="font-size:14.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + escapeHtml(p.name) + '</strong>' +
          '</div>' +
          '<span class="gn-cluster-count">' + p.count + (p.count === 1 ? ' story' : ' stories') + '</span>' +
          '</div>' +
          '<div style="font-size:13px;color:var(--gn-text-secondary);line-height:1.38;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;">' +
          escapeHtml(p.latest.title) +
          '</div>' +
          '<div style="font-size:12px;color:var(--gn-blue);font-weight:600;margin-top:auto;">Filter by publisher &rsaquo;</div>' +
          '</div>'
        );
      })
      .join('');

    document.getElementById('story-list').innerHTML =
      '<div style="padding:4px 16px 6px;font-size:13.5px;color:var(--gn-text-muted);">Select any publication to filter all Googlebooks reporting from that source.</div>' +
      '<div class="gn-grid-cards">' + cardsHtml + '</div>';
  }

  function renderApp() {
    if (!state.includeGoogleBooksInForYou && state.section === 'google_books') {
      state.section = 'for_you';
    }
    const gbTab = document.getElementById('tab-google-books');
    if (gbTab) gbTab.hidden = !state.includeGoogleBooksInForYou;

    // Sync tabs active classes
    document.querySelectorAll('.gn-tab').forEach((btn) => {
      const active = btn.getAttribute('data-section') === state.section;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    // Sync bottom nav active classes
    document.querySelectorAll('.gn-nav-item').forEach((btn) => {
      const nav = btn.getAttribute('data-nav');
      const active =
        nav === 'listen'
          ? state.listen.active
          : nav === state.navTab;
      btn.classList.toggle('active', active);
    });

    // Sync controls inputs
    document.getElementById('select-sort').value = state.sortBy;
    document.getElementById('select-time').value = state.timeRange;
    document.getElementById('btn-clear-input').hidden = state.liveQuery.length === 0;
    const followBadge = state.savedIds.length > 0 ? 'Following (' + state.savedIds.length + ')' : 'Following';
    document.getElementById('nav-following-label').textContent = followBadge;

    renderQuickKeywords();
    renderActiveFiltersBar();
    renderSidebar();

    if (state.navTab === 'following') {
      renderFollowingView();
    } else if (state.navTab === 'newsstand') {
      renderNewsstandView();
    } else {
      renderHomeFeed();
    }
  }

  // Toast helper
  let toastTimeout = null;
  function showToast(message, undoCallback) {
    const bar = document.getElementById('toast-bar');
    clearTimeout(toastTimeout);
    bar.innerHTML =
      '<span>' + escapeHtml(message) + '</span>' +
      (undoCallback
        ? '<button type="button" id="btn-toast-undo" style="border:none;background:transparent;color:#8ab4f8;font-weight:700;cursor:pointer;padding:0;">Undo</button>'
        : '');
    bar.hidden = false;
    if (undoCallback) {
      document.getElementById('btn-toast-undo').addEventListener('click', () => {
        undoCallback();
        bar.hidden = true;
      });
    }
    toastTimeout = setTimeout(() => {
      bar.hidden = true;
    }, 3600);
  }

  // Keyword Filter Mutations
  function addPinnedKeyword(raw) {
    const kw = (raw || '').trim();
    if (!kw) return;
    const exists = state.pinnedKeywords.some((p) => p.toLowerCase() === kw.toLowerCase());
    if (!exists) {
      state.pinnedKeywords.push(kw);
    }
    state.liveQuery = '';
    document.getElementById('input-keyword').value = '';
    state.navTab = 'home';
    renderApp();
  }

  function togglePinnedKeyword(kw) {
    const idx = state.pinnedKeywords.findIndex((p) => p.toLowerCase() === kw.toLowerCase());
    if (idx >= 0) {
      state.pinnedKeywords.splice(idx, 1);
    } else {
      state.pinnedKeywords.push(kw);
    }
    state.navTab = 'home';
    renderApp();
  }

  function toggleFollowKeyword(kw, forceAdd) {
    const idx = state.followedKeywords.findIndex((f) => f.toLowerCase() === kw.toLowerCase());
    if (idx >= 0 && !forceAdd) {
      state.followedKeywords.splice(idx, 1);
      showToast('Removed "' + kw + '" from Following');
    } else if (idx === -1) {
      state.followedKeywords.unshift(kw);
      showToast('Following "' + kw + '"');
    }
    saveStorage('gb_followed_kw', state.followedKeywords);
    renderApp();
  }

  function resetAllFilters() {
    state.liveQuery = '';
    state.pinnedKeywords = [];
    state.publisherFilter = '';
    state.timeRange = 'all';
    state.sortBy = 'newest';
    document.getElementById('input-keyword').value = '';
    renderApp();
  }

  // Modal helpers (Article Reader, Full Coverage, Story Overflow Menu, Profile Settings)
  function openModal(html, small) {
    const backdrop = document.getElementById('modal-backdrop');
    const sheet = document.getElementById('modal-sheet');
    sheet.classList.toggle('gn-sheet-sm', Boolean(small));
    sheet.innerHTML = html;
    backdrop.hidden = false;
  }

  function closeModal() {
    document.getElementById('modal-backdrop').hidden = true;
  }

  function openArticleReader(articleId) {
    const article = state.articles.find((a) => a.id === articleId);
    if (!article) return;
    const pub = getPublisherStyle(article.source);
    const isSaved = state.savedIds.includes(article.id);
    const related = state.articles
      .filter((a) => a.clusterId === article.clusterId && a.id !== article.id && !state.hiddenSources.includes(a.source))
      .slice(0, 3);

    const tagsHtml = (article.tags || [])
      .map((t) => '<button type="button" class="gn-kw-chip" data-modal-kw="' + escapeHtml(t) + '">+ Filter: ' + escapeHtml(t) + '</button>')
      .join('');

    const relatedHtml = related.length
      ? '<div style="margin-top:18px;padding-top:14px;border-top:1px solid var(--gn-divider);">' +
        '<div style="font-size:13px;font-weight:600;color:var(--gn-blue);margin-bottom:8px;">Full coverage: Also reporting on this story</div>' +
        related
          .map(
            (r) =>
              '<div style="padding:8px 0;border-bottom:1px solid var(--gn-divider);cursor:pointer;" data-modal-open="' + escapeHtml(r.id) + '">' +
              '<div style="font-size:12px;color:var(--gn-text-muted);">' + escapeHtml(r.source) + ' &bull; ' + escapeHtml(formatRelativeTime(r.timestamp)) + '</div>' +
              '<div style="font-size:14px;font-weight:500;color:var(--gn-text-primary);margin-top:2px;">' + escapeHtml(r.title) + '</div>' +
              '</div>'
          )
          .join('') +
        '</div>'
      : '';

    openModal(
      '<div class="gn-sheet-header">' +
        '<div class="gn-pub-row" style="margin:0;flex-wrap:wrap;">' +
          '<span class="gn-pub-icon" style="width:22px;height:22px;background-color:' + pub.bg + ';">' + escapeHtml(pub.label) + '</span>' +
          '<span style="font-size:14px;font-weight:600;">' + escapeHtml(article.source) + '</span>' +
          (article.author ? '<span style="font-size:12px;color:var(--gn-text-muted);">&bull; ' + escapeHtml(article.author) + '</span>' : '') +
          '<span style="font-size:12px;color:var(--gn-text-muted);">&bull; ' + escapeHtml(formatRelativeTime(article.timestamp)) + '</span>' +
        '</div>' +
        '<button type="button" class="gn-icon-btn" id="btn-modal-close" aria-label="Close">&times;</button>' +
      '</div>' +
      '<div class="gn-hero-img-wrap" style="margin-bottom:14px;cursor:default;">' +
        '<img src="' + escapeHtml(resolveImage(article.image)) + '" alt="' + escapeHtml(article.title) + '" />' +
      '</div>' +
      '<h2 style="margin:0 0 10px;font-size:21px;line-height:1.32;font-weight:600;">' + escapeHtml(article.title) + '</h2>' +
      '<p style="margin:0 0 14px;font-size:15px;line-height:1.58;color:var(--gn-text-secondary);">' + escapeHtml(article.summary) + '</p>' +
      '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:18px;">' + tagsHtml + '</div>' +
      '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:10px;">' +
        '<a class="gn-primary-cta" href="' + escapeHtml(article.link) + '" target="_blank" rel="noopener noreferrer">' +
          (article.isReddit ? 'View thread on ' + escapeHtml(article.subreddit || 'Reddit') : 'Read on ' + escapeHtml(article.source)) + ' &#8599;' +
        '</a>' +
        '<button type="button" class="gn-seemore-btn" id="btn-reader-save" style="padding:10px 16px;">' +
          (isSaved ? '&#9733; Saved' : '&#9734; Save story') +
        '</button>' +
        '<button type="button" class="gn-seemore-btn" id="btn-reader-listen" style="padding:10px 16px;">' +
          '&#127911; Listen' +
        '</button>' +
      '</div>' +
      relatedHtml,
      false
    );

    document.getElementById('btn-modal-close').addEventListener('click', closeModal);
    document.getElementById('btn-reader-save').addEventListener('click', () => {
      toggleSaveArticle(article.id);
      openArticleReader(article.id);
    });
    document.getElementById('btn-reader-listen').addEventListener('click', () => {
      closeModal();
      startListenBriefing(article.id);
    });
  }

  function openFullCoverageModal(clusterId, seedArticleId) {
    const clusterArticles = state.articles
      .filter((a) => a.clusterId === clusterId && !state.hiddenSources.includes(a.source))
      .sort((a, b) => b.timestamp - a.timestamp);

    if (!clusterArticles.length) return;
    const title = clusterArticles[0].clusterTitle || 'Full Coverage';

    const itemsHtml = clusterArticles
      .map((a) => {
        const pub = getPublisherStyle(a.source);
        const highlight = a.id === seedArticleId ? 'background-color:var(--gn-surface-tonal);border-radius:12px;' : '';
        return (
          '<div style="padding:12px 10px;border-bottom:1px solid var(--gn-divider);cursor:pointer;' + highlight + '" data-modal-open="' + escapeHtml(a.id) + '">' +
          '<div class="gn-pub-row">' +
          '<span class="gn-pub-icon" style="background-color:' + pub.bg + ';">' + escapeHtml(pub.label) + '</span>' +
          '<span class="gn-pub-name">' + escapeHtml(a.source) + '</span>' +
          '<span style="font-size:12px;color:var(--gn-text-muted);margin-left:auto;">' + escapeHtml(formatRelativeTime(a.timestamp)) + '</span>' +
          '</div>' +
          '<div style="font-size:15.5px;font-weight:500;line-height:1.35;color:var(--gn-text-primary);">' + escapeHtml(a.title) + '</div>' +
          '</div>'
        );
      })
      .join('');

    openModal(
      '<div class="gn-sheet-header">' +
        '<div>' +
          '<div style="display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:700;color:var(--gn-blue);margin-bottom:4px;">' +
            FULL_COVERAGE_SVG + '<span>FULL COVERAGE &bull; ' + clusterArticles.length + ' PERSPECTIVES</span>' +
          '</div>' +
          '<h2 style="margin:0;font-size:19px;font-weight:600;">' + escapeHtml(title) + '</h2>' +
        '</div>' +
        '<button type="button" class="gn-icon-btn" id="btn-modal-close" aria-label="Close">&times;</button>' +
      '</div>' +
      '<div>' + itemsHtml + '</div>',
      false
    );

    document.getElementById('btn-modal-close').addEventListener('click', closeModal);
  }

  function toggleSaveArticle(articleId) {
    const idx = state.savedIds.indexOf(articleId);
    if (idx >= 0) {
      state.savedIds.splice(idx, 1);
      showToast('Removed from Saved stories');
    } else {
      state.savedIds.unshift(articleId);
      showToast('Saved to Following');
    }
    saveStorage('gb_saved_ids', state.savedIds);
    renderApp();
  }

  function openStoryOverflowMenu(articleId) {
    const article = state.articles.find((a) => a.id === articleId);
    if (!article) return;
    const isSaved = state.savedIds.includes(article.id);
    const primaryTag = (article.tags && article.tags[0]) || 'Googlebooks';

    openModal(
      '<div class="gn-sheet-header">' +
        '<div style="font-size:14px;font-weight:600;line-height:1.35;padding-right:8px;">' + escapeHtml(article.title) + '</div>' +
        '<button type="button" class="gn-icon-btn" id="btn-modal-close" aria-label="Close">&times;</button>' +
      '</div>' +
      '<div>' +
        '<button type="button" class="gn-menu-action" id="menu-act-save">' +
          '<span>' + (isSaved ? '&#9733;' : '&#9734;') + '</span>' +
          '<span>' + (isSaved ? 'Remove from saved stories' : 'Save for later') + '</span>' +
        '</button>' +
        '<button type="button" class="gn-menu-action" id="menu-act-coverage">' +
          FULL_COVERAGE_SVG +
          '<span>View Full Coverage of this topic</span>' +
        '</button>' +
        '<button type="button" class="gn-menu-action" id="menu-act-kw">' +
          '<span>&#128269;</span>' +
          '<span>Filter feed by keyword "' + escapeHtml(primaryTag) + '"</span>' +
        '</button>' +
        '<button type="button" class="gn-menu-action" id="menu-act-pub">' +
          '<span>&#128240;</span>' +
          '<span>More stories from ' + escapeHtml(article.source) + '</span>' +
        '</button>' +
        '<button type="button" class="gn-menu-action" id="menu-act-listen">' +
          '<span>&#127911;</span>' +
          '<span>Listen to story in Audio Briefing</span>' +
        '</button>' +
        '<button type="button" class="gn-menu-action" id="menu-act-hide">' +
          '<span>&#128683;</span>' +
          '<span>Hide all stories from ' + escapeHtml(article.source) + '</span>' +
        '</button>' +
        '<button type="button" class="gn-menu-action" id="menu-act-share">' +
          '<span>&#128279;</span>' +
          '<span>Copy story link</span>' +
        '</button>' +
      '</div>',
      true
    );

    document.getElementById('btn-modal-close').addEventListener('click', closeModal);
    document.getElementById('menu-act-save').addEventListener('click', () => {
      closeModal();
      toggleSaveArticle(article.id);
    });
    document.getElementById('menu-act-coverage').addEventListener('click', () => {
      openFullCoverageModal(article.clusterId, article.id);
    });
    document.getElementById('menu-act-kw').addEventListener('click', () => {
      closeModal();
      addPinnedKeyword(primaryTag);
    });
    document.getElementById('menu-act-pub').addEventListener('click', () => {
      closeModal();
      state.publisherFilter = article.source;
      state.navTab = 'home';
      renderApp();
    });
    document.getElementById('menu-act-listen').addEventListener('click', () => {
      closeModal();
      startListenBriefing(article.id);
    });
    document.getElementById('menu-act-hide').addEventListener('click', () => {
      closeModal();
      const src = article.source;
      if (!state.hiddenSources.includes(src)) {
        state.hiddenSources.push(src);
        saveStorage('gb_hidden_sources', state.hiddenSources);
        renderApp();
        showToast('Hid stories from ' + src, () => {
          state.hiddenSources = state.hiddenSources.filter((s) => s !== src);
          saveStorage('gb_hidden_sources', state.hiddenSources);
          renderApp();
        });
      }
    });
    document.getElementById('menu-act-share').addEventListener('click', () => {
      closeModal();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(article.link).catch(() => {});
      }
      showToast('Story link copied to clipboard');
    });
  }

  function openProfileModal() {
    openModal(
      '<div class="gn-sheet-header">' +
        '<div>' +
          '<h2 style="margin:0;font-size:18px;font-weight:600;">Googlebooks News Preferences</h2>' +
          '<div style="font-size:12.5px;color:var(--gn-text-muted);margin-top:2px;">Customize appearance &amp; aggregation scope</div>' +
        '</div>' +
        '<button type="button" class="gn-icon-btn" id="btn-modal-close" aria-label="Close">&times;</button>' +
      '</div>' +
      '<div style="display:flex;flex-direction:column;gap:6px;">' +
        '<button type="button" class="gn-menu-action" id="pref-toggle-dark" style="justify-content:space-between;">' +
          '<span>Dark theme</span>' +
          '<strong style="color:var(--gn-blue);">' + (state.darkMode ? 'On' : 'Off') + '</strong>' +
        '</button>' +
        '<button type="button" class="gn-menu-action" id="pref-toggle-gbooks" style="justify-content:space-between;">' +
          '<span>Include "Google Books" digital library articles</span>' +
          '<strong style="color:var(--gn-blue);">' + (state.includeGoogleBooksInForYou ? 'Included' : 'Excluded') + '</strong>' +
        '</button>' +
        '<button type="button" class="gn-menu-action" id="pref-refresh-live" style="justify-content:space-between;">' +
          '<span>Sync live Google News RSS feed</span>' +
          '<strong style="color:var(--gn-blue);">Refresh now &#8635;</strong>' +
        '</button>' +
        (state.hiddenSources.length > 0
          ? '<button type="button" class="gn-menu-action" id="pref-restore-hidden" style="justify-content:space-between;">' +
              '<span>Hidden publishers (' + state.hiddenSources.length + ')</span>' +
              '<strong style="color:var(--gn-blue);">Restore all</strong>' +
            '</button>'
          : '') +
      '</div>',
      true
    );

    document.getElementById('btn-modal-close').addEventListener('click', closeModal);
    document.getElementById('pref-toggle-dark').addEventListener('click', () => {
      applyTheme(!state.darkMode);
      openProfileModal();
    });
    document.getElementById('pref-toggle-gbooks').addEventListener('click', () => {
      state.includeGoogleBooksInForYou = !state.includeGoogleBooksInForYou;
      saveStorage('gb_include_gbooks', state.includeGoogleBooksInForYou);
      renderApp();
      openProfileModal();
    });
    document.getElementById('pref-refresh-live').addEventListener('click', () => {
      closeModal();
      syncLiveRssFeed(true);
    });
    const restoreBtn = document.getElementById('pref-restore-hidden');
    if (restoreBtn) {
      restoreBtn.addEventListener('click', () => {
        state.hiddenSources = [];
        saveStorage('gb_hidden_sources', []);
        renderApp();
        openProfileModal();
      });
    }
  }

  // "Listen •" Audio Briefing Player (Web Speech API + visual timer fallback)
  function updateListenUI() {
    const bar = document.getElementById('listen-player-bar');
    bar.hidden = !state.listen.active;
    if (!state.listen.active) return;

    const current = state.listen.queue[state.listen.index];
    document.getElementById('listen-queue-pos').textContent =
      (state.listen.index + 1) + ' / ' + state.listen.queue.length;
    document.getElementById('listen-current-title').textContent = current
      ? current.source + ': ' + current.title
      : 'Googlebooks Audio Briefing';
    document.getElementById('listen-status-badge').textContent = state.listen.playing
      ? 'PLAYING BRIEFING'
      : 'PAUSED';
    document.getElementById('btn-listen-speed').textContent = state.listen.speed + '×';

    const playIcon = document.getElementById('icon-listen-play');
    playIcon.innerHTML = state.listen.playing
      ? '<path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/>'
      : '<path d="M8 5v14l11-7z"/>';
  }

  function stopSpeech() {
    clearTimeout(state.listen.timer);
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}
    }
  }

  function speakCurrentQueueItem() {
    stopSpeech();
    if (!state.listen.active || !state.listen.playing) {
      updateListenUI();
      return;
    }
    const item = state.listen.queue[state.listen.index];
    if (!item) return;
    updateListenUI();

    const advance = () => {
      if (!state.listen.active || !state.listen.playing) return;
      if (state.listen.index < state.listen.queue.length - 1) {
        state.listen.index++;
        speakCurrentQueueItem();
      } else {
        state.listen.playing = false;
        updateListenUI();
      }
    };

    if ('speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined') {
      try {
        const utter = new SpeechSynthesisUtterance(
          'From ' + item.source + '. ' + item.title + '. ' + item.summary
        );
        utter.rate = state.listen.speed;
        utter.onend = advance;
        utter.onerror = () => {
          state.listen.timer = setTimeout(advance, 6000 / state.listen.speed);
        };
        window.speechSynthesis.speak(utter);
        // Safety fallback timer in case headless/sandboxed browser has no TTS audio sink
        state.listen.timer = setTimeout(advance, 16000 / state.listen.speed);
        return;
      } catch (_) {}
    }
    state.listen.timer = setTimeout(advance, 7000 / state.listen.speed);
  }

  function startListenBriefing(startArticleId) {
    const pool = getFilteredAndSortedArticles();
    const queue = pool.length > 0 ? pool.slice(0, 8) : state.articles.slice(0, 8);
    if (!queue.length) return;

    let idx = 0;
    if (startArticleId) {
      const found = queue.findIndex((a) => a.id === startArticleId);
      if (found >= 0) {
        idx = found;
      } else {
        const target = state.articles.find((a) => a.id === startArticleId);
        if (target) queue.unshift(target);
      }
    }

    state.listen.queue = queue;
    state.listen.index = idx;
    state.listen.active = true;
    state.listen.playing = true;
    renderApp();
    speakCurrentQueueItem();
  }

  function parseUtcDateString(pubDateStr) {
    const raw = String(pubDateStr || '').trim();
    const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(raw)
      ? raw.replace(' ', 'T') + 'Z'
      : raw;
    const parsed = Date.parse(normalized);
    return Number.isNaN(parsed) ? Date.now() : parsed;
  }

  function classifyClientRssItem(rawTitle, link, pubDateStr) {
    let title = String(rawTitle || '').trim();
    let source = 'Google News';
    const dashIdx = title.lastIndexOf(' - ');
    if (dashIdx > 12) {
      source = title.slice(dashIdx + 3).trim();
      title = title.slice(0, dashIdx).trim();
    }
    const tl = title.toLowerCase();
    if (!title || tl.includes('blue origin') || tl.includes('spacex')) return null;
    if (/google books|digitise|digitization|publishers sue|copyright|library/.test(tl)) return null;

    let category = 'os';
    if (/review|tried every|my week with|better now|tough sell|weakest|saddled with|hands-on|impressions/.test(tl)) category = 'reviews';
    else if (/acer|asus|lenovo|dell xps|detachable|duet|oled|cyber monday|intel|qualcomm|hardware/.test(tl)) category = 'hardware';

    let clusterId = 'googlebook-platform-reviews';
    let clusterTitle = 'Googlebook Platform Hands-On & Industry Analysis';
    let image = 'os_hero.jpg';
    let summary = 'Latest reporting on Googlebooks, Android-powered laptop hardware, and Googlebook OS software updates.';
    const tags = ['Googlebooks'];

    if (/december|hefty os update|caps lock|virtual desk|quick insert|smb/.test(tl)) {
      clusterId = 'december-os-update';
      clusterTitle = 'Googlebook OS December 2026 Update Rollout';
      image = /caps lock|quick insert|remap/.test(tl) ? 'keyboard_thumb.jpg' : 'os_hero.jpg';
      tags.push('December Update', 'Googlebook OS');
    } else if (/chrome 158|chrome 157|multi-profile|eyedropper/.test(tl)) {
      clusterId = 'chrome-googlebook';
      clusterTitle = 'Chrome Browser Upgrades on Googlebook OS';
      image = 'browser_workspace.jpg';
      tags.push('Chrome 158', 'Googlebook OS');
    } else if (/acer/.test(tl)) {
      clusterId = 'acer-googlebook-14';
      clusterTitle = 'Acer Googlebook 14 Global Launch & Reviews';
      image = 'convertible_hero.jpg';
      tags.push('Acer', 'Hardware');
    } else if (/lenovo|detachable|duet/.test(tl)) {
      clusterId = 'lenovo-googlebook';
      clusterTitle = 'Lenovo Googlebook 15 & Detachable Duet 13';
      image = 'detachable_thumb.jpg';
      tags.push('Lenovo', 'Detachable');
    }

    const timestamp = parseUtcDateString(pubDateStr);
    return {
      title,
      source,
      link: link || 'https://news.google.com/search?q=Googlebooks',
      isoDate: new Date(timestamp).toISOString(),
      timestamp,
      category,
      clusterId,
      clusterTitle,
      image,
      summary,
      tags,
      relevance: 88
    };
  }

  function parseLiveRedditItem(it) {
    if (!it || !it.title) return null;
    const title = String(it.title).replace(/\u200b/g, '').trim();
    const link = String(it.link || '');
    const subMatch = link.match(/reddit\.com\/(r\/[^/]+)\//i);
    const subreddit = subMatch ? subMatch[1] : 'r/Googlebook';
    const tl = title.toLowerCase();

    if (subreddit.toLowerCase() !== 'r/googlebook' && !tl.includes('googlebook')) {
      return null;
    }

    const author = String(it.author || '').replace(/^\/u\//i, 'u/').trim();
    const rawHtml = String(it.content || it.description || '');
    const plain = rawHtml
      .replace(/<[^>]+>/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/submitted by\s+\/u\/\S+[\s\S]*/i, '')
      .replace(/\[link\]|\[comments\]/gi, '')
      .replace(/\s+/g, ' ')
      .trim();

    const summary = plain && plain.toLowerCase() !== 'comments'
      ? plain.slice(0, 280)
      : 'Community discussion thread on ' + subreddit + (author ? ' posted by ' + author : '') + ' covering Googlebooks hardware, OS updates, and daily workflows.';

    let category = 'os';
    if (/acer|asus|lenovo|duet|dell|xps|15 inch|hardware/.test(tl)) category = 'hardware';
    else if (/rough edges|two weeks|opinions|success|why people buying|quitting|worst launch|don't buy|not a chromebook/.test(tl)) category = 'reviews';

    let clusterId = 'googlebook-platform-reviews';
    let clusterTitle = 'Googlebook Platform Hands-On & Industry Analysis';
    let image = 'browser_workspace.jpg';
    const tags = ['Reddit', subreddit];

    if (/december|quick insert|november update|new update/.test(tl)) {
      clusterId = 'december-os-update';
      clusterTitle = 'Googlebook OS December 2026 Update Rollout';
      image = /quick insert|caps lock/.test(tl) ? 'keyboard_thumb.jpg' : 'os_hero.jpg';
      tags.push('December Update', 'Googlebook OS');
    } else if (/acer/.test(tl)) {
      clusterId = 'acer-googlebook-14';
      clusterTitle = 'Acer Googlebook 14 Global Launch & Reviews';
      image = 'convertible_hero.jpg';
      tags.push('Acer', 'Hardware');
    } else if (/lenovo|duet|15 inch/.test(tl)) {
      clusterId = 'lenovo-googlebook';
      clusterTitle = 'Lenovo Googlebook 15 & Detachable Duet 13';
      image = 'detachable_thumb.jpg';
      tags.push('Lenovo', 'Hardware');
    } else if (/linux|lineageos|root|foldlink|terminal|doodlebook/.test(tl)) {
      clusterId = 'reddit-community-mods';
      clusterTitle = 'Reddit Community Mods, Linux & Android Tools';
      image = 'ai_chip_thumb.jpg';
      tags.push('Googlebook OS', 'Linux');
    } else {
      tags.push('Googlebooks');
    }

    const timestamp = parseUtcDateString(it.pubDate);
    return {
      title,
      source: 'Reddit · ' + subreddit,
      sourceUrl: 'https://www.reddit.com/' + subreddit + '/',
      author,
      subreddit,
      isReddit: true,
      link: link || 'https://www.reddit.com/r/Googlebook/',
      isoDate: new Date(timestamp).toISOString(),
      timestamp,
      category,
      clusterId,
      clusterTitle,
      image,
      summary,
      tags,
      relevance: subreddit.toLowerCase() === 'r/googlebook' ? 91 : 87
    };
  }

  function mergeIncomingArticles(incoming) {
    const seen = new Set();
    const merged = [];
    incoming.concat(state.articles).forEach((item, idx) => {
      const key = (item.isReddit ? 'rd:' : 'nw:') + item.title.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 46);
      if (seen.has(key)) return;
      seen.add(key);
      merged.push({ ...item, id: item.id || 'm-' + (idx + 1) });
    });
    merged.sort((a, b) => b.timestamp - a.timestamp);
    state.articles = merged;
    state.isLiveSynced = true;
    renderApp();
    return merged.length;
  }

  // Live Google News + Reddit RSS Sync (Node /api/news backend + client-side rss2json for GitHub Pages)
  async function syncLiveRssFeed(showFeedback) {
    if (window.location.protocol === 'file:') {
      if (showFeedback) showToast('Feed up to date (' + getFilteredAndSortedArticles().length + ' stories & posts)');
      return;
    }
    const refreshBtn = document.getElementById('btn-refresh-feed');
    refreshBtn.classList.add('active');
    try {
      const incoming = [];
      let usedBackend = false;

      if (!window.location.hostname.endsWith('github.io')) {
        try {
          const res = await fetch('api/news', { cache: 'no-store' });
          if (res.ok) {
            const data = await res.json();
            if (data && data.ok && Array.isArray(data.articles) && data.articles.length > 0) {
              incoming.push.apply(incoming, data.articles);
              usedBackend = true;
            }
          }
        } catch (_) {}
      }

      if (!usedBackend) {
        const rssEndpoints = [
          { type: 'news', url: 'https://news.google.com/rss/search?q=Googlebooks&hl=en-US&gl=US&ceid=US:en' },
          { type: 'reddit', url: 'https://www.reddit.com/r/Googlebook/new/.rss' },
          { type: 'reddit', url: 'https://www.reddit.com/r/Googlebook/.rss' },
          { type: 'reddit', url: 'https://www.reddit.com/search.rss?q=%22Googlebooks%22+OR+%22Googlebook%22&sort=new' }
        ];
        const settled = await Promise.allSettled(
          rssEndpoints.map((ep) =>
            fetch('https://api.rss2json.com/v1/api.json?rss_url=' + encodeURIComponent(ep.url))
              .then((r) => (r.ok ? r.json() : null))
              .then((json) => ({ type: ep.type, items: (json && json.items) || [] }))
          )
        );
        settled.forEach((res) => {
          if (res.status !== 'fulfilled' || !res.value) return;
          res.value.items.forEach((it) => {
            const parsed = res.value.type === 'reddit'
              ? parseLiveRedditItem(it)
              : classifyClientRssItem(it.title, it.link, it.pubDate);
            if (parsed) incoming.push(parsed);
          });
        });
      }

      if (incoming.length > 0) {
        mergeIncomingArticles(incoming);
      }
      if (showFeedback) {
        const visibleCount = getFilteredAndSortedArticles().length;
        showToast('Synced live news & Reddit posts (' + visibleCount + ' items)');
      }
    } catch (_) {
      if (showFeedback) {
        showToast('Feed ready (' + getFilteredAndSortedArticles().length + ' news & Reddit items)');
      }
    } finally {
      refreshBtn.classList.remove('active');
    }
  }

  // Event bindings
  function bindEvents() {
    window.addEventListener('scroll', () => {
      document.getElementById('app-header').classList.toggle('scrolled', window.scrollY > 6);
    });

    // Top bar
    document.getElementById('btn-search-focus').addEventListener('click', () => {
      state.navTab = 'home';
      renderApp();
      const inp = document.getElementById('input-keyword');
      inp.focus();
      inp.select();
    });

    document.getElementById('brand-home').addEventListener('click', () => {
      state.navTab = 'home';
      state.section = 'for_you';
      resetAllFilters();
    });

    document.getElementById('btn-refresh-feed').addEventListener('click', () => {
      syncLiveRssFeed(true);
    });

    document.getElementById('btn-profile').addEventListener('click', openProfileModal);

    // Keyboard shortcut "/" to focus keyword filter
    document.addEventListener('keydown', (e) => {
      if (e.key === '/' && document.activeElement.tagName !== 'INPUT') {
        e.preventDefault();
        document.getElementById('input-keyword').focus();
      } else if (e.key === 'Escape') {
        closeModal();
      }
    });

    // Category tabs
    document.getElementById('category-tabs').addEventListener('click', (e) => {
      const tab = e.target.closest('.gn-tab');
      if (!tab) return;
      state.section = tab.getAttribute('data-section');
      state.navTab = 'home';
      renderApp();
    });

    // Keyword input, pin button, clear button, sort & time selects
    const kwInput = document.getElementById('input-keyword');
    kwInput.addEventListener('input', () => {
      state.liveQuery = kwInput.value;
      state.navTab = 'home';
      renderApp();
    });
    kwInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        addPinnedKeyword(kwInput.value);
      }
    });

    document.getElementById('btn-pin-keyword').addEventListener('click', () => {
      if (kwInput.value.trim()) {
        addPinnedKeyword(kwInput.value);
      } else {
        kwInput.focus();
      }
    });

    document.getElementById('btn-clear-input').addEventListener('click', () => {
      kwInput.value = '';
      state.liveQuery = '';
      renderApp();
      kwInput.focus();
    });

    document.getElementById('select-sort').addEventListener('change', (e) => {
      state.sortBy = e.target.value;
      renderApp();
    });

    document.getElementById('select-time').addEventListener('change', (e) => {
      state.timeRange = e.target.value;
      renderApp();
    });

    // Quick keyword chips
    document.getElementById('quick-keywords-row').addEventListener('click', (e) => {
      const chip = e.target.closest('[data-kw]');
      if (!chip) return;
      togglePinnedKeyword(chip.getAttribute('data-kw'));
    });

    // Active filter bar delegation
    document.getElementById('active-filters-bar').addEventListener('click', (e) => {
      const rem = e.target.closest('[data-remove-kw]');
      if (rem) {
        togglePinnedKeyword(rem.getAttribute('data-remove-kw'));
        return;
      }
      const fol = e.target.closest('[data-follow-kw]');
      if (fol) {
        toggleFollowKeyword(fol.getAttribute('data-follow-kw'));
        return;
      }
      if (e.target.closest('#btn-toggle-match')) {
        state.matchMode = state.matchMode === 'ANY' ? 'ALL' : 'ANY';
        renderApp();
        return;
      }
      if (e.target.closest('#btn-clear-pub')) {
        state.publisherFilter = '';
        renderApp();
        return;
      }
      if (e.target.closest('#btn-reset-all')) {
        resetAllFilters();
      }
    });

    // Section heading chevron
    document.getElementById('btn-section-heading').addEventListener('click', () => {
      if (state.navTab !== 'home') {
        state.navTab = 'home';
      } else if (state.publisherFilter) {
        state.publisherFilter = '';
      } else {
        state.section = state.section === 'for_you' ? 'headlines' : 'for_you';
      }
      renderApp();
    });

    // Story list delegation
    document.getElementById('story-list').addEventListener('click', (e) => {
      const actionEl = e.target.closest('[data-action]');
      if (actionEl) {
        const act = actionEl.getAttribute('data-action');
        const id = actionEl.getAttribute('data-id');
        if (act === 'coverage') {
          const art = state.articles.find((a) => a.id === id);
          if (art) openFullCoverageModal(art.clusterId, art.id);
        } else if (act === 'menu') {
          openStoryOverflowMenu(id);
        } else if (act === 'open') {
          openArticleReader(id);
        }
        return;
      }

      const jumpKw = e.target.closest('[data-jump-kw]');
      if (jumpKw) {
        state.pinnedKeywords = [jumpKw.getAttribute('data-jump-kw')];
        state.navTab = 'home';
        state.section = 'for_you';
        renderApp();
        return;
      }

      const unfollowKw = e.target.closest('[data-unfollow-kw]');
      if (unfollowKw) {
        toggleFollowKeyword(unfollowKw.getAttribute('data-unfollow-kw'));
        return;
      }

      const unhideSrc = e.target.closest('[data-unhide-src]');
      if (unhideSrc) {
        const src = unhideSrc.getAttribute('data-unhide-src');
        state.hiddenSources = state.hiddenSources.filter((s) => s !== src);
        saveStorage('gb_hidden_sources', state.hiddenSources);
        renderApp();
        return;
      }

      const filterPub = e.target.closest('[data-filter-pub]');
      if (filterPub) {
        state.publisherFilter = filterPub.getAttribute('data-filter-pub');
        state.navTab = 'home';
        state.section = 'for_you';
        renderApp();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });

    // Desktop sidebar delegation
    document.getElementById('sidebar-clusters').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-open-cluster]');
      if (!btn) return;
      openFullCoverageModal(btn.getAttribute('data-open-cluster'));
    });

    document.getElementById('sidebar-publishers').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-filter-pub]');
      if (!btn) return;
      const pub = btn.getAttribute('data-filter-pub');
      state.publisherFilter = state.publisherFilter === pub ? '' : pub;
      state.navTab = 'home';
      renderApp();
    });

    document.getElementById('btn-sidebar-newsstand').addEventListener('click', () => {
      state.navTab = 'newsstand';
      renderApp();
    });

    // Bottom Navigation Bar
    document.querySelector('.gn-bottom-nav').addEventListener('click', (e) => {
      const navBtn = e.target.closest('[data-nav]');
      if (!navBtn) return;
      const target = navBtn.getAttribute('data-nav');
      if (target === 'listen') {
        if (state.listen.active) {
          state.listen.playing = !state.listen.playing;
          if (state.listen.playing) speakCurrentQueueItem();
          else {
            stopSpeech();
            updateListenUI();
          }
        } else {
          startListenBriefing();
        }
        renderApp();
        return;
      }
      state.navTab = target;
      renderApp();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    // Listen Mini-Player Controls
    document.getElementById('btn-listen-toggle').addEventListener('click', () => {
      state.listen.playing = !state.listen.playing;
      if (state.listen.playing) speakCurrentQueueItem();
      else {
        stopSpeech();
        updateListenUI();
      }
    });

    document.getElementById('btn-listen-prev').addEventListener('click', () => {
      if (state.listen.index > 0) {
        state.listen.index--;
      } else {
        state.listen.index = state.listen.queue.length - 1;
      }
      state.listen.playing = true;
      speakCurrentQueueItem();
    });

    document.getElementById('btn-listen-next').addEventListener('click', () => {
      if (state.listen.index < state.listen.queue.length - 1) {
        state.listen.index++;
      } else {
        state.listen.index = 0;
      }
      state.listen.playing = true;
      speakCurrentQueueItem();
    });

    document.getElementById('btn-listen-speed').addEventListener('click', () => {
      const speeds = [1, 1.25, 1.5];
      const nextIdx = (speeds.indexOf(state.listen.speed) + 1) % speeds.length;
      state.listen.speed = speeds[nextIdx];
      if (state.listen.playing) speakCurrentQueueItem();
      else updateListenUI();
    });

    document.getElementById('btn-listen-close').addEventListener('click', () => {
      stopSpeech();
      state.listen.active = false;
      state.listen.playing = false;
      updateListenUI();
      renderApp();
    });

    // Modal backdrop & delegated modal clicks
    const backdrop = document.getElementById('modal-backdrop');
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) {
        closeModal();
        return;
      }
      const openArt = e.target.closest('[data-modal-open]');
      if (openArt) {
        openArticleReader(openArt.getAttribute('data-modal-open'));
        return;
      }
      const modalKw = e.target.closest('[data-modal-kw]');
      if (modalKw) {
        closeModal();
        addPinnedKeyword(modalKw.getAttribute('data-modal-kw'));
      }
    });
  }

  // Initialize
  bindEvents();
  renderApp();
  syncLiveRssFeed(false);
})();
