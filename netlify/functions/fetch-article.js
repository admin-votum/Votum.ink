// Votum / deFramed — Article Content Fetcher
// Fetches and extracts readable text from any article URL.
// Never flatten the whole document: publisher navigation, share controls,
// editorial chrome, and footer copy are not article content.

function cleanHtml(value = '') {
  return String(value)
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<!\[CDATA\[|\]\]>/g, '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#8217;|&#8216;/gi, "'")
    .replace(/&#8220;|&#8221;/gi, '"')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractReadableArticleText(html = '') {
  const blockPattern = /<(p|h[1-6]|blockquote|figcaption)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  const regions = [
    html.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i)?.[1],
    html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1],
    html.match(/<[^>]+role=["']main["'][^>]*>([\s\S]*?)<\/[^>]+>/i)?.[1],
    html.match(/<div[^>]+(?:class|id)=["'][^"']*(?:article|story|post-content|entry-content)[^"']*["'][^>]*>([\s\S]*?)<\/div>/i)?.[1],
  ].filter(Boolean);
  const noise = /^(share|tweet|email|subscribe|sign in|log in|menu|advertisement|related stories|more from|editors? notes?|meet our editorial team)/i;
  const candidates = [];

  for (const region of regions) {
    const blocks = [];
    for (const match of region.matchAll(blockPattern)) {
      const text = cleanHtml(match[2]);
      if (text.length >= 35 && !noise.test(text)) blocks.push(text);
    }
    if (blocks.length) candidates.push(blocks);
  }

  if (!candidates.length) return '';
  return candidates.sort((a, b) => b.join('').length - a.join('').length)[0].join('\n\n');
}

function normalizeArticleText(value = '') {
  if (!value) return '';
  return (extractReadableArticleText(value) || cleanHtml(value)).slice(0, 3000);
}

exports.handler = async function(event) {
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Content-Type': 'application/json',
  };

  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers, body: '' };

  try {
    const { url, fallbackText = '' } = JSON.parse(event.body || '{}');
    if (!url) return { statusCode: 400, headers, body: JSON.stringify({ error: 'url required' }) };

    const cleanFallback = normalizeArticleText(fallbackText);

    const fallbackResponse = () => ({
      statusCode: 200,
      headers,
      body: JSON.stringify({
        title: '',
        description: cleanFallback,
        source: new URL(url).hostname.replace('www.', ''),
        image: null,
        bodyText: cleanFallback,
        url,
        fromFeed: true,
      }),
    });

    // Fetch the article
    let res;
    try {
      res = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; deFramed/1.0; +https://deframed.net)',
          'Accept': 'text/html,application/xhtml+xml',
          'Accept-Language': 'en-US,en;q=0.9',
        },
        signal: AbortSignal.timeout(15000),
      });
    } catch (fetchError) {
      if (cleanFallback) return fallbackResponse();
      throw fetchError;
    }

    if (!res.ok) {
      if (cleanFallback) return fallbackResponse();
      throw new Error(`Failed to fetch: ${res.status}`);
    }

    const html = await res.text();

    // Extract title
    const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    const title = titleMatch ? titleMatch[1].replace(' - ', ' — ').trim() : '';

    // Extract meta description
    const descMatch = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i)
                   || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']description["']/i);
    const description = descMatch ? descMatch[1].trim() : '';

    // Extract OG title (often cleaner)
    const ogTitleMatch = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i)
                      || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:title["']/i);
    const ogTitle = ogTitleMatch ? ogTitleMatch[1].trim() : '';

    // Extract source name
    const ogSiteMatch = html.match(/<meta[^>]+property=["']og:site_name["'][^>]+content=["']([^"']+)["']/i)
                     || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:site_name["']/i);
    const source = ogSiteMatch ? ogSiteMatch[1].trim() : new URL(url).hostname.replace('www.', '');

    // Extract OG image
    const ogImgMatch = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i)
                    || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
    const image = ogImgMatch ? ogImgMatch[1].trim() : null;

    // Extract only readable article blocks. Never use the whole page as a fallback.
    const bodyText = normalizeArticleText(html) || cleanFallback;
    if (!bodyText) throw new Error('No readable article text found');

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        title: ogTitle || title,
        description: description,
        source,
        image,
        bodyText,
        url,
      }),
    };

  } catch(err) {
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: err.message }),
    };
  }
};
