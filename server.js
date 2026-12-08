const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'docs');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

// In-memory cache for live Google News RSS queries
const rssCache = new Map();
const CACHE_TTL_MS = 2 * 60 * 1000;

function fetchUrl(targetUrl, timeoutMs = 7000) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      targetUrl,
      {
        headers: {
          'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36',
          Accept: 'application/rss+xml, application/xml, text/xml, */*'
        },
        timeout: timeoutMs
      },
      (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          res.resume();
          return resolve(fetchUrl(res.headers.location, timeoutMs));
        }
        if (res.statusCode !== 200) {
          res.resume();
          return reject(new Error(`HTTP ${res.statusCode}`));
        }
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
      }
    );
    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Request timed out'));
    });
  });
}

function decodeXmlEntities(str) {
  if (!str) return '';
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

function classifyLiveItem(title, source) {
  const t = title.toLowerCase();
  let category = 'os';
  if (/google books|digitise|digitization|publishers sue|copyright|library|scholar/.test(t)) {
    category = 'google_books';
  } else if (/review|tried every|my week with|better now|tough sell|weakest|saddled with|hands-on|impressions|made better/.test(t)) {
    category = 'reviews';
  } else if (/acer|asus|lenovo|dell xps|detachable|duet|oled|cyber monday|intel|qualcomm|hardware|complete list/.test(t)) {
    category = 'hardware';
  }

  let clusterId = 'googlebook-platform-reviews';
  let clusterTitle = 'Googlebook Platform Hands-On & Industry Analysis';
  let image = 'os_hero.jpg';
  let summary = 'Latest reporting on Googlebooks, Android-powered laptop hardware, and Googlebook OS software updates.';
  const tags = [];

  if (/december|hefty os update|caps lock|virtual desk|quick insert|smb|glowbar|file tools/.test(t)) {
    clusterId = 'december-os-update';
    clusterTitle = 'Googlebook OS December 2026 Update Rollout';
    tags.push('December Update', 'Googlebook OS');
    if (/caps lock|quick insert|remap/.test(t)) {
      image = 'keyboard_thumb.jpg';
      tags.push('Caps Lock');
      summary = "Google's December Googlebook OS update allows remapping the built-in Quick Insert and G keys back to Caps Lock alongside SMB network share support.";
    } else if (/virtual desk|multitasking/.test(t)) {
      image = 'browser_workspace.jpg';
      tags.push('Virtual Desks');
      summary = 'The December 2026 Googlebook OS release adds a taskbar Virtual Desks switcher, cross-desk window dragging, pinned Drive folders, and Linux GPU acceleration.';
    } else {
      image = 'os_hero.jpg';
      summary = 'Rolling out with the December security patch, Googlebook OS adds 16+ community-requested features including key remapping, network shares, and split-view Text editing.';
    }
  } else if (/chrome 158|chrome 157|multi-profile|eyedropper/.test(t)) {
    clusterId = 'chrome-googlebook';
    clusterTitle = 'Chrome Browser Upgrades on Googlebook OS';
    image = 'browser_workspace.jpg';
    tags.push('Chrome 158', 'Googlebook OS', 'Browser');
    summary = 'Desktop-class Chrome upgrades on Googlebook OS introduce Ctrl+O local file opening, floating autofill, Web EyeDropper API support, and multi-profile switching.';
  } else if (/acer/.test(t)) {
    clusterId = 'acer-googlebook-14';
    clusterTitle = 'Acer Googlebook 14 Global Launch & Reviews';
    image = 'convertible_hero.jpg';
    tags.push('Acer', 'OLED', 'Hardware');
    summary = "Acer's convertible Googlebook 14 features a 120Hz OLED touchscreen, Intel Core Ultra processors, and built-in Gemini Intelligence.";
  } else if (/lenovo|detachable|duet/.test(t)) {
    clusterId = 'lenovo-googlebook';
    clusterTitle = 'Lenovo Googlebook 15 & Detachable Duet 13';
    image = 'detachable_thumb.jpg';
    tags.push('Lenovo', 'Detachable', 'Hardware');
    summary = 'Lenovo expands the Googlebook lineup across 15-inch clamshell laptops and upcoming detachable magnetic-folio Googlebook Duet hardware.';
  } else if (/asus|dell|cyber monday|complete list/.test(t)) {
    clusterId = 'oem-flagship-googlebooks';
    clusterTitle = 'ASUS Googlebook 14 & Dell XPS Googlebook';
    image = 'convertible_hero.jpg';
    tags.push('Hardware');
    if (/asus/.test(t)) tags.push('ASUS');
    if (/dell/.test(t)) tags.push('Dell XPS');
    summary = 'Flagship ASUS and Dell Googlebook laptops pair ultra-thin aluminum hardware and OLED displays with Googlebook OS.';
  } else if (category === 'google_books') {
    clusterId = 'google-books-library-ai';
    clusterTitle = 'Google Books Digitization, SEO & AI Copyright';
    image = 'library_thumb.jpg';
    tags.push('Google Books', 'Digitization', 'AI & Publishing');
    summary = 'News covering university library digitization partnerships with Google Books, publishing AI copyright disputes, and Googlebooks brand overlap.';
  } else if (/ram|npu|gemini|ai|chip|magic pointer/.test(t)) {
    clusterId = 'googlebook-ai-silicon';
    clusterTitle = 'On-Device Gemini AI & NPU Memory Optimization';
    image = 'ai_chip_thumb.jpg';
    tags.push('Gemini AI', 'RAM & NPU');
    summary = 'Updated NPU drivers and memory tuning on Googlebooks optimize local Gemini Intelligence workloads while freeing system RAM.';
  } else {
    tags.push('Googlebooks');
  }

  if (/oled/.test(t) && !tags.includes('OLED')) tags.push('OLED');
  if (/review/.test(t) && !tags.includes('Review')) tags.push('Review');

  const tier1 = new Set([
    'The Verge', 'Ars Technica', '9to5Google', 'Chrome Unboxed', 'Engadget',
    'PCMag', 'ZDNET', 'ExtremeTech', 'Android Authority', 'blog.google',
    'MakeUseOf', 'Notebookcheck', 'CNET', 'Thurrott.com', 'The Guardian',
    'TechCrunch', 'Fast Company'
  ]);
  let relevance = tier1.has(source) ? 90 : 76;
  if (t.includes('googlebooks')) relevance += 8;
  else if (t.includes('googlebook')) relevance += 5;

  return { category, clusterId, clusterTitle, image, summary, tags, relevance: Math.min(99, relevance) };
}

function parseRssXml(xml) {
  const items = [];
  const itemRegex = /<item>([\s\S]*?)<\/item>/g;
  let match;
  while ((match = itemRegex.exec(xml)) !== null) {
    const block = match[1];
    const rawTitle = decodeXmlEntities((block.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || '').trim();
    const link = decodeXmlEntities((block.match(/<link>([\s\S]*?)<\/link>/) || [])[1] || '').trim();
    const pubDate = decodeXmlEntities((block.match(/<pubDate>([\s\S]*?)<\/pubDate>/) || [])[1] || '').trim();
    const sourceMatch = block.match(/<source(?:\s+url="([^"]*)")?>([\s\S]*?)<\/source>/);
    const sourceUrl = sourceMatch ? decodeXmlEntities(sourceMatch[1] || '') : '';
    const source = sourceMatch ? decodeXmlEntities(sourceMatch[2] || '').trim() : 'Google News';

    let title = rawTitle;
    const suffix = ` - ${source}`;
    if (title.endsWith(suffix)) {
      title = title.slice(0, -suffix.length).trim();
    }
    if (!title) continue;
    const tl = title.toLowerCase();
    if (tl.includes('blue origin') || tl.includes('spacex')) continue;

    const parsedTs = Date.parse(pubDate);
    const timestamp = Number.isNaN(parsedTs) ? Date.now() : parsedTs;
    const isoDate = new Date(timestamp).toISOString();
    const meta = classifyLiveItem(title, source);
    if (meta.category === 'google_books') continue;

    items.push({
      title,
      source,
      sourceUrl,
      link,
      isoDate,
      timestamp,
      ...meta
    });
  }
  return items;
}

function parseRedditJsonItems(jsonStr) {
  let data;
  try {
    data = JSON.parse(jsonStr);
  } catch (_) {
    return [];
  }
  if (!data || !Array.isArray(data.items)) return [];

  const posts = [];
  for (const it of data.items) {
    if (!it || !it.title) continue;
    const title = decodeXmlEntities(String(it.title)).replace(/\u200b/g, '').trim();
    const link = String(it.link || '');
    const subMatch = link.match(/reddit\.com\/(r\/[^/]+)\//i);
    const subreddit = subMatch ? subMatch[1] : 'r/Googlebook';
    const tl = title.toLowerCase();
    if (subreddit.toLowerCase() !== 'r/googlebook' && !tl.includes('googlebook')) continue;

    const author = String(it.author || '').replace(/^\/u\//i, 'u/').trim();
    const rawHtml = String(it.content || it.description || '');
    const plain = decodeXmlEntities(rawHtml.replace(/<[^>]+>/g, ' '))
      .replace(/submitted by\s+\/u\/\S+[\s\S]*/i, '')
      .replace(/\[link\]|\[comments\]/gi, '')
      .replace(/\s+/g, ' ')
      .trim();

    const rawDate = String(it.pubDate || '').trim();
    const normDate = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(rawDate)
      ? rawDate.replace(' ', 'T') + 'Z'
      : rawDate;
    const parsedTs = Date.parse(normDate);
    const timestamp = Number.isNaN(parsedTs) ? Date.now() : parsedTs;

    const meta = classifyLiveItem(title, 'Reddit · ' + subreddit);
    if (/linux|lineageos|root|foldlink|terminal|doodlebook/.test(tl)) {
      meta.clusterId = 'reddit-community-mods';
      meta.clusterTitle = 'Reddit Community Mods, Linux & Android Tools';
      meta.image = 'ai_chip_thumb.jpg';
      if (!meta.tags.includes('Linux')) meta.tags.push('Linux');
    }
    const tags = Array.from(new Set(['Reddit', subreddit, ...meta.tags]));
    const summary = plain && plain.toLowerCase() !== 'comments'
      ? plain.slice(0, 280)
      : `Community discussion thread on ${subreddit}${author ? ' posted by ' + author : ''} covering Googlebooks hardware, OS updates, and daily workflows.`;

    posts.push({
      title,
      source: `Reddit · ${subreddit}`,
      sourceUrl: `https://www.reddit.com/${subreddit}/`,
      author,
      subreddit,
      isReddit: true,
      link: link || 'https://www.reddit.com/r/Googlebook/',
      isoDate: new Date(timestamp).toISOString(),
      timestamp,
      category: meta.category === 'google_books' ? 'reviews' : meta.category,
      clusterId: meta.clusterId,
      clusterTitle: meta.clusterTitle,
      image: meta.image,
      summary,
      tags,
      relevance: subreddit.toLowerCase() === 'r/googlebook' ? 91 : 87
    });
  }
  return posts;
}

async function aggregateLiveGooglebooksNews(customQuery) {
  const cacheKey = customQuery || '__default__';
  const cached = rssCache.get(cacheKey);
  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    return { articles: cached.articles, cached: true, fetchedAt: cached.fetchedAt };
  }

  const queries = customQuery
    ? [`Googlebooks ${customQuery}`, `Googlebook ${customQuery}`]
    : ['Googlebooks', 'Googlebook OS update', 'Googlebook laptop', 'Googlebook review'];

  const redditFeeds = customQuery
    ? [`https://www.reddit.com/search.rss?q=${encodeURIComponent('Googlebook ' + customQuery)}&sort=new`]
    : [
        'https://www.reddit.com/r/Googlebook/new/.rss',
        'https://www.reddit.com/r/Googlebook/.rss',
        'https://www.reddit.com/search.rss?q=%22Googlebooks%22+OR+%22Googlebook%22&sort=new'
      ];

  const [newsResults, redditResults] = await Promise.all([
    Promise.allSettled(
      queries.map((q) => {
        const rssUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=en-US&gl=US&ceid=US:en`;
        return fetchUrl(rssUrl);
      })
    ),
    Promise.allSettled(
      redditFeeds.map((rf) => {
        const apiUrl = `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(rf)}`;
        return fetchUrl(apiUrl);
      })
    )
  ]);

  const seen = new Set();
  const merged = [];

  for (const res of newsResults) {
    if (res.status === 'fulfilled') {
      const parsed = parseRssXml(res.value);
      for (const item of parsed) {
        const key = 'nw:' + item.title.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 48);
        if (seen.has(key)) continue;
        seen.add(key);
        merged.push(item);
      }
    }
  }

  for (const res of redditResults) {
    if (res.status === 'fulfilled') {
      const parsed = parseRedditJsonItems(res.value);
      for (const item of parsed) {
        const key = 'rd:' + item.title.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 48);
        if (seen.has(key)) continue;
        seen.add(key);
        merged.push(item);
      }
    }
  }

  merged.sort((a, b) => b.timestamp - a.timestamp);
  const numbered = merged.slice(0, 95).map((item, idx) => ({
    id: `live-${idx + 1}`,
    ...item
  }));

  if (numbered.length > 0) {
    const now = Date.now();
    rssCache.set(cacheKey, { articles: numbered, fetchedAt: now });
    return { articles: numbered, cached: false, fetchedAt: now };
  }

  throw new Error('No live RSS items available');
}

const server = http.createServer(async (req, res) => {
  try {
    const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

    if (parsedUrl.pathname === '/api/news') {
      const q = (parsedUrl.searchParams.get('q') || '').trim();
      try {
        const payload = await aggregateLiveGooglebooksNews(q);
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store'
        });
        return res.end(JSON.stringify({ ok: true, live: true, ...payload }));
      } catch (err) {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ ok: false, live: false, error: err.message }));
      }
    }

    let reqPath = parsedUrl.pathname === '/' ? '/index.html' : parsedUrl.pathname;
    reqPath = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, '');
    const filePath = path.join(PUBLIC_DIR, reqPath);

    if (!filePath.startsWith(PUBLIC_DIR)) {
      res.writeHead(403);
      return res.end('Forbidden');
    }

    fs.readFile(filePath, (err, content) => {
      if (err) {
        res.writeHead(err.code === 'ENOENT' ? 404 : 500, { 'Content-Type': 'text/plain' });
        return res.end(err.code === 'ENOENT' ? 'Not Found' : 'Server Error');
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      res.end(content);
    });
  } catch (e) {
    res.writeHead(500, { 'Content-Type': 'text/plain' });
    res.end('Internal Server Error');
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Googlebooks News Aggregator listening on http://localhost:${PORT}`);
});
