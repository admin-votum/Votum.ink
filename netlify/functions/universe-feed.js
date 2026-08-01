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
