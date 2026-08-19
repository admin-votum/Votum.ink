// Universe RSS bridge
//
// This endpoint exposes headline-level metadata from the public RSS feeds used
// by ArtOfFact and deFramed. It never fetches around a paywall or republishes
// article bodies; every item links back to the original publisher.

const SCIENCE_SOURCES = [
  { url: "https://www.nasa.gov/feed/", source: "NASA", category: "science" },
  {
    url: "https://www.esa.int/rssfeed/Our_Activities/Space_News",
    source: "ESA",
    category: "science",
  },
  {
    url: "https://www.space.com/feeds/all",
    source: "Space.com",
    category: "science",
  },
  {
    url: "https://phys.org/rss-feed/",
    source: "Phys.org",
    category: "science",
  },
  {
    url: "https://www.sciencedaily.com/rss/all.xml",
    source: "ScienceDaily",
    category: "science",
  },
  {
    url: "https://www.nature.com/nature.rss",
    source: "Nature",
    category: "science",
  },
  {
    url: "https://www.quantamagazine.org/feed/",
    source: "Quanta",
    category: "science",
  },
  {
    url: "https://www.newscientist.com/feed/home/",
    source: "New Scientist",
    category: "science",
  },
  {
    url: "https://www.livescience.com/feeds/all",
    source: "Live Science",
    category: "science",
  },
  {
    url: "https://www.smithsonianmag.com/rss/latest_articles/",
    source: "Smithsonian",
    category: "science",
  },
  {
    url: "https://www.atlasobscura.com/feeds/latest",
    source: "Atlas Obscura",
    category: "science",
  },
  {
    url: "https://feeds.arstechnica.com/arstechnica/science",
    source: "Ars Technica",
    category: "science",
  },
  {
    url: "https://news.mit.edu/rss/research",
    source: "MIT News",
    category: "science",
  },
];

const NEWS_SOURCES = [
  {
    url: "https://feeds.reuters.com/reuters/topNews",
    source: "Reuters",
    category: "news",
  },
  {
    url: "http://feeds.bbci.co.uk/news/rss.xml",
    source: "BBC News",
    category: "news",
  },
  {
    url: "https://feeds.foxnews.com/foxnews/politics",
    source: "Fox News",
    category: "news",
  },
  {
    url: "https://theintercept.com/feed/?rss",
    source: "The Intercept",
    category: "news",
  },
  {
    url: "https://www.theguardian.com/world/rss",
    source: "The Guardian",
    category: "news",
  },
  {
    url: "https://feeds.skynews.com/feeds/rss/world.xml",
    source: "Sky News",
    category: "news",
  },
  {
    url: "https://rss.politico.com/politics-news.xml",
    source: "Politico",
    category: "news",
  },
  {
    url: "https://feeds.feedburner.com/breitbart",
    source: "Breitbart",
    category: "news",
  },
  {
    url: "https://feeds.npr.org/1001/rss.xml",
    source: "NPR",
    category: "news",
  },
  {
    url: "https://www.aljazeera.com/xml/rss/all.xml",
    source: "Al Jazeera",
    category: "news",
  },
  {
    url: "http://rss.cnn.com/rss/cnn_topstories.rss",
    source: "CNN",
    category: "news",
  },
  {
    url: "https://thehill.com/news/feed/",
    source: "The Hill",
    category: "news",
  },
  {
    url: "https://abcnews.go.com/abcnews/topstories",
    source: "ABC News",
    category: "news",
  },
  {
    url: "https://www.cbsnews.com/latest/rss/main",
    source: "CBS News",
    category: "news",
  },
];

const SOURCES = [...SCIENCE_SOURCES, ...NEWS_SOURCES];
const MAX_PER_SOURCE = 4;
const MAX_ITEMS = 36;
const CACHE_TTL = 5 * 60 * 1000;

// Temporary five-item conversation room for Forum testing. The query parameter
// gives this phase its own comment namespace, so the earlier RSS experiments
// remain intact and can be restored without deleting test data.
const STATIC_TEST_ARTICLES = [
  {
    id: "https://www.newscientist.com/article/2583782-spacex-crash-site-on-moon-revealed-by-south-korean-orbiter/?frm_test=forum-council",
    headline: "SpaceX crash site on moon revealed by South Korean orbiter",
    description: "A South Korean orbiter has revealed the site of a reported lunar impact, giving scientists a closer look at the moon's growing record of human-made visitors.",
    url: "https://www.newscientist.com/article/2583782-spacex-crash-site-on-moon-revealed-by-south-korean-orbiter/?frm_test=forum-council",
    image: "https://www.newscientist.com/wp-content/uploads/2026/08/SEI_307613104.jpg",
    source: "New Scientist",
    category: "science",
    publishedAt: "2026-08-07T11:04:40.000Z",
  },
  {
    id: "https://www.newscientist.com/article/2583296-could-geoengineering-ice-arches-help-preserve-arctic-sea-ice/?frm_test=forum-council",
    headline: "Could geoengineering ‘ice arches’ help preserve Arctic sea ice?",
    description: "Researchers are exploring whether engineered ice structures could help slow the loss of Arctic sea ice.",
    url: "https://www.newscientist.com/article/2583296-could-geoengineering-ice-arches-help-preserve-arctic-sea-ice/?frm_test=forum-council",
    image: "https://www.newscientist.com/wp-content/uploads/2026/08/SEI_307431927.jpg",
    source: "New Scientist",
    category: "science",
    publishedAt: "2026-08-07T11:00:00.000Z",
  },
  {
    id: "https://www.sciencedaily.com/releases/2026/08/260806050713.htm?frm_test=forum-council",
    headline: "Earth’s molten core suddenly reversed direction — and scientists don’t know why",
    description: "New observations suggest a surprising change in the motion of Earth's molten core, opening fresh questions about the planet beneath us.",
    url: "https://www.sciencedaily.com/releases/2026/08/260806050713.htm?frm_test=forum-council",
    source: "ScienceDaily",
    category: "science",
    publishedAt: "2026-08-07T10:24:52.000Z",
  },
  {
    id: "https://www.livescience.com/space/space-exploration/nasa-grants-voyager-2-probe-another-year-of-power-with-risky-big-bang-maneuver-now-will-it-work-for-voyager-1?frm_test=forum-council",
    headline: "NASA grants Voyager 2 probe another year of power with risky ‘Big Bang’ maneuver",
    description: "NASA is attempting a risky power-saving maneuver to extend Voyager 2's mission and learn whether a similar approach could help Voyager 1.",
    url: "https://www.livescience.com/space/space-exploration/nasa-grants-voyager-2-probe-another-year-of-power-with-risky-big-bang-maneuver-now-will-it-work-for-voyager-1?frm_test=forum-council",
    image: "https://cdn.mos.cms.futurecdn.net/UbGVdsGpa7MfEzeSc6yadJ-1280-80.jpg",
    source: "Live Science",
    category: "science",
    publishedAt: "2026-08-07T10:00:00.000Z",
  },
  {
    id: "https://phys.org/news/2026-08-microbreaks-key-boosting-energy.html?frm_test=forum-council",
    headline: "Microbreaks key to boosting energy and motivation at work, study finds",
    description: "A study suggests that brief breaks may help restore energy and motivation during the working day.",
    url: "https://phys.org/news/2026-08-microbreaks-key-boosting-energy.html?frm_test=forum-council",
    image: "https://scx1.b-cdn.net/csz/news/tmb/2026/office-breaks.jpg",
    source: "Phys.org",
    category: "science",
    publishedAt: "2026-08-07T11:40:01.000Z",
  },
];

function cleanHtml(value = "") {
  return String(value)
    .replace(/<!\[CDATA\[|\]\]>/g, "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&#x27;|&#39;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#160;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function readTag(block, tag) {
  const match = block.match(
    new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, "i"),
  );
  return cleanHtml(match?.[1] || "");
}

function readLink(block) {
  const rssLink = readTag(block, "link");
  if (rssLink) return rssLink;

  return block.match(/<link\b[^>]*href=["']([^"']+)["'][^>]*>/i)?.[1] || "";
}

function readImage(block) {
  const image =
    block.match(
      /<media:(?:content|thumbnail)\b[^>]*url=["']([^"']+)["']/i,
    )?.[1] ||
    block.match(/<enclosure\b[^>]*url=["']([^"']+)["'][^>]*>/i)?.[1] ||
    block.match(/<img\b[^>]*(?:src|data-src)=["']([^"']+)["'][^>]*>/i)?.[1] ||
    "";

  try {
    const parsed = new URL(image);
    return parsed.protocol === "https:" ? parsed.href : "";
  } catch {
    return "";
  }
}

function parseDate(value) {
  const timestamp = Date.parse(value);
  return Number.isNaN(timestamp)
    ? undefined
    : new Date(timestamp).toISOString();
}

function parseFeed(xml, source) {
  const blocks = [
    ...(String(xml).match(/<item\b[\s\S]*?<\/item>/gi) || []),
    ...(String(xml).match(/<entry\b[\s\S]*?<\/entry>/gi) || []),
  ];

  return blocks
    .map((block) => {
      const title = readTag(block, "title");
      const url = readLink(block);
      const publishedAt = parseDate(
        readTag(block, "pubDate") ||
          readTag(block, "published") ||
          readTag(block, "updated") ||
          readTag(block, "dc:date"),
      );
      const description =
        readTag(block, "description") || readTag(block, "summary");

      if (!title || title.length < 15 || !/^https?:\/\//i.test(url)) {
        return null;
      }

      return {
        id: url,
        headline: title,
        description: description.slice(0, 280),
        url,
        image: readImage(block) || undefined,
        source: source.source,
        category: source.category,
        publishedAt,
      };
    })
    .filter(Boolean)
    .slice(0, MAX_PER_SOURCE);
}

async function fetchSource(source) {
  try {
    const response = await fetch(source.url, {
      headers: {
        Accept:
          "application/rss+xml, application/atom+xml, application/xml, text/xml",
        "User-Agent": "VotumUniverse/1.0 (+https://votum.ink)",
      },
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) return [];
    return parseFeed(await response.text(), source);
  } catch {
    return [];
  }
}

function dedupeAndSort(items) {
  const seenUrls = new Set();
  const seenTitles = new Set();

  return items
    .filter((item) => {
      const titleKey = item.headline.toLowerCase().replace(/\W+/g, " ").trim();
      if (seenUrls.has(item.url) || seenTitles.has(titleKey)) return false;
      seenUrls.add(item.url);
      seenTitles.add(titleKey);
      return true;
    })
    .sort((a, b) => {
      const aTime = a.publishedAt ? Date.parse(a.publishedAt) : 0;
      const bTime = b.publishedAt ? Date.parse(b.publishedAt) : 0;
      return bTime - aTime;
    })
    .slice(0, MAX_ITEMS);
}

let cachedFeed;
let cachedAt = 0;

exports.handler = async function handler() {
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Content-Type": "application/json",
    "Cache-Control": "public, max-age=300, stale-while-revalidate=600",
  };

  if (process.env.FRM_STATIC_UNIVERSE === "true") {
    return {
      statusCode: 200,
      headers: {...headers, "Cache-Control": "no-store"},
      body: JSON.stringify({
        articles: STATIC_TEST_ARTICLES,
        count: STATIC_TEST_ARTICLES.length,
        generatedAt: new Date().toISOString(),
        mode: "static-test",
      }),
    };
  }

  if (cachedFeed && Date.now() - cachedAt < CACHE_TTL) {
    return { statusCode: 200, headers, body: JSON.stringify(cachedFeed) };
  }

  const results = await Promise.all(SOURCES.map(fetchSource));
  const articles = dedupeAndSort(results.flat());

  cachedFeed = {
    articles,
    count: articles.length,
    generatedAt: new Date().toISOString(),
  };
  cachedAt = Date.now();

  return { statusCode: 200, headers, body: JSON.stringify(cachedFeed) };
};
