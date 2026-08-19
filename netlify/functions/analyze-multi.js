// Votum Cross-AI Analytics Engine
// Several minds. One article. Agree to disagree.
// Claude · ChatGPT · Gemini · DeepSeek
// No SDK dependencies — pure fetch

const MODEL_NAMES = ['Claude', 'ChatGPT', 'Gemini', 'DeepSeek'];

function buildScoringPrompt(model) {
  const personalities = {
    claude: `You are Claude, evaluating this article for Votum's cross-AI clarity engine. You weight Evidence Strength and Constructive Value highly. Honest, nuanced assessment.`,
    chatgpt: `You are GPT-4, evaluating this article for Votum's cross-AI clarity engine. You weight Source Quality and Consensus highly. Balanced, methodical assessment.`,
    gemini: `You are Gemini evaluating an article for Votum's cross-AI clarity engine. Weight Bias & Framing and context highly. Be concise.`,
    deepseek: `You are DeepSeek, evaluating this article for Votum's cross-AI clarity engine. You weight Consensus and Source Quality highly. Systematic assessment.`,
  };

  return `${personalities[model]}

Evaluate on six dimensions (0-100 each):
1. CONSENSUS — How consistently covered across media spectrum?
2. SOURCE_QUALITY — How credible is this publication?
3. EVIDENCE_STRENGTH — Are claims supported by data and named sources?
4. BIAS_FRAMING — How neutral is the language? Headline accurate to content?
5. CONSISTENCY — Does article deliver what headline promises?
6. CONSTRUCTIVE_VALUE — Adds understanding or generates heat?

Also provide:
- LEAN: left / center-left / center / center-right / right
- FLAGS: array of specific issues found (max 3)
- REASONING: one sentence core finding

Return ONLY valid JSON, no markdown:
{
  "scores": {
    "consensus": 0,
    "source_quality": 0,
    "evidence_strength": 0,
    "bias_framing": 0,
    "consistency": 0,
    "constructive_value": 0
  },
  "overall": 0,
  "lean": "center",
  "flags": [],
  "reasoning": ""
}`;
}

function calcOverall(scores) {
  if (!scores) return 50;
  const weights = {
    consensus: 0.15, source_quality: 0.20,
    evidence_strength: 0.20, bias_framing: 0.20,
    consistency: 0.15, constructive_value: 0.10,
  };
  return Math.round(
    Object.entries(weights).reduce((sum, [k, w]) => sum + (scores[k] || 50) * w, 0)
  );
}

/*
 * Spread is only meaningful relative to the models that actually answered, so
 * every label carries the real count. A silent model narrows the spread, which
 * would otherwise make a degraded response look like stronger agreement.
 */
function getSpreadSignal(results) {
  const n = results.length;

  if (n < 2) {
    return {
      level: 'insufficient',
      label: 'Single reading — no spread to report',
      desc: 'Only one model answered, so there is no disagreement to measure. Read this as one opinion, not a consensus.',
      color: '#8A4A3A',
      spread: null,
      models_count: n,
    };
  }

  const overalls = results.map(s => s.overall);
  const spread = Math.max(...overalls) - Math.min(...overalls);
  const base = { spread, models_count: n };

  if (spread < 15) return { ...base, level:'consensus', label:`Strong consensus across ${n} models`, desc:`${n} minds largely agree on how to read this piece.`, color:'#3A7A4A' };
  if (spread < 30) return { ...base, level:'partial', label:'Partial consensus — some perspectives differ', desc:`${n} minds find different things worth noting. Worth a closer read.`, color:'#7A5A2A' };
  if (spread < 45) return { ...base, level:'contested', label:'Models debate this — worth your full attention', desc:`Significant disagreement across ${n} minds. The debate itself is the signal.`, color:'#8A4A3A' };
  return { ...base, level:'debate', label:`${n} minds, ${n} readings — this is the interesting one`, desc:'Substantial disagreement. Not a warning — an invitation. Read as a judge reads a contested case.', color:'#8A3A6A' };
}

/*
 * Thresholds are proportional rather than absolute: with only three models
 * answering, a fixed "4 agree" bar can never be met and every article would
 * read as contested.
 */
function getPerspectiveConsensus(results) {
  const leans = results.map(r => r.lean || 'center');
  const counts = leans.reduce((acc, l) => { acc[l]=(acc[l]||0)+1; return acc; }, {});
  const [topLean, topCount] = Object.entries(counts).sort((a,b) => b[1]-a[1])[0];
  if (topCount === results.length) return topLean;
  if (topCount / results.length > 0.5) return `Leaning ${topLean}`;
  return 'Contested — perspectives differ across models';
}

/**
 * Model errors are surfaced to the caller so a silent failure is visible rather
 * than being read as agreement. Anything key-shaped is stripped first, since
 * provider error bodies can echo the request.
 */
function describeFailure(reason) {
  const message = String(reason?.message || reason || 'unknown error');
  return message
    .replace(/(key|token|authorization)=[^&\s"]+/gi, '$1=[redacted]')
    .replace(/\b(sk|pub)[-_][A-Za-z0-9_-]{8,}/g, '[redacted]')
    .slice(0, 200);
}

function parseJSON(text) {
  const clean = text.replace(/```json|```/g, '').trim();
  // Try direct parse first
  try {
    const match = clean.match(/\{[\s\S]*\}/);
    if (match) return JSON.parse(match[0]);
    return JSON.parse(clean);
  } catch(e) {
    // Try to recover incomplete JSON by closing open braces
    try {
      let partial = clean;
      const match = partial.match(/\{[\s\S]*/);
      if (match) {
        partial = match[0];
        // Count unclosed braces and close them
        let open = 0;
        for (const c of partial) {
          if (c === '{') open++;
          if (c === '}') open--;
        }
        // Remove trailing comma if present
        partial = partial.replace(/,\s*$/, '');
        // Close any open braces
        partial += '}'.repeat(Math.max(0, open));
        return JSON.parse(partial);
      }
    } catch(e2) {}
    throw new Error(`JSON parse failed: ${text.slice(0, 100)}`);
  }
}

async function callClaude(title, description, source) {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': process.env.ANTHROPIC_KEY,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-6',
      max_tokens: 600,
      system: buildScoringPrompt('claude'),
      messages: [{ role: 'user', content: `Title: ${title}\nSource: ${source}\nDescription: ${description}` }]
    })
  });
  const data = await res.json();
  if (!data.content?.[0]?.text) throw new Error(`Claude returned no text (${data.error?.message || res.status})`);
  const parsed = parseJSON(data.content[0].text);
  parsed.overall = calcOverall(parsed.scores);
  return { model: 'Claude', ...parsed };
}

async function callOpenAI(title, description, source) {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${process.env.OPENAI_KEY}` },
    body: JSON.stringify({
      model: 'gpt-4o-mini', max_tokens: 600,
      messages: [
        { role: 'system', content: buildScoringPrompt('chatgpt') },
        { role: 'user', content: `Title: ${title}\nSource: ${source}\nDescription: ${description}` }
      ]
    })
  });
  const data = await res.json();
  if (!data.choices?.[0]?.message?.content) throw new Error(`ChatGPT returned no text (${data.error?.message || res.status})`);
  const parsed = parseJSON(data.choices[0].message.content);
  parsed.overall = calcOverall(parsed.scores);
  return { model: 'ChatGPT', ...parsed };
}


async function callGemini(title, description, source) {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': process.env.GEMINI_KEY,
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: buildScoringPrompt('gemini') + `\n\nTitle: ${title}\nSource: ${source}\nDescription: ${description}` }] }],
        /*
         * 2.5 is a thinking model and reasoning tokens are drawn from
         * maxOutputTokens before any text is emitted. Without a zero thinking
         * budget the call finishes as MAX_TOKENS with no parts at all, which
         * reads as the model declining to answer.
         */
        generationConfig: {
          maxOutputTokens: 2000,
          temperature: 0.1,
          thinkingConfig: { thinkingBudget: 0 },
        }
      })
    }
  );
  const data = await res.json();
  const candidate = data.candidates?.[0];
  if (!candidate?.content?.parts?.[0]?.text) {
    const detail = data.error?.message || candidate?.finishReason || JSON.stringify(data).slice(0, 200);
    throw new Error(`Gemini returned no text (${detail})`);
  }
  const parsed = parseJSON(data.candidates[0].content.parts[0].text);
  parsed.overall = calcOverall(parsed.scores);
  return { model: 'Gemini', ...parsed };
}

async function callDeepSeek(title, description, source) {
  const res = await fetch('https://api.deepseek.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${process.env.DEEPSEEK_KEY}` },
    body: JSON.stringify({
      model: 'deepseek-chat', max_tokens: 600,
      messages: [
        { role: 'system', content: buildScoringPrompt('deepseek') },
        { role: 'user', content: `Title: ${title}\nSource: ${source}\nDescription: ${description}` }
      ]
    })
  });
  const data = await res.json();
  if (!data.choices?.[0]?.message?.content) throw new Error(`DeepSeek returned no text (${data.error?.message || res.status})`);
  const parsed = parseJSON(data.choices[0].message.content);
  parsed.overall = calcOverall(parsed.scores);
  return { model: 'DeepSeek', ...parsed };
}

exports.handler = async function(event) {
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Content-Type': 'application/json',
  };

  if (event.httpMethod === 'OPTIONS') return { statusCode:200, headers, body:'' };

  try {
    const { title, description, source } = JSON.parse(event.body || '{}');
    if (!title) return { statusCode:400, headers, body: JSON.stringify({ error:'title required' }) };

    // Fire all models in parallel — graceful degradation if any fail
    const settled = await Promise.allSettled([
      callClaude(title, description||'', source||''),
      callOpenAI(title, description||'', source||''),
      callGemini(title, description||'', source||''),
      callDeepSeek(title, description||'', source||''),
    ]);

    const results = settled
      .filter(r => r.status === 'fulfilled')
      .map(r => r.value);

    const models_missing = settled
      .map((r, i) => ({ result: r, model: MODEL_NAMES[i] }))
      .filter(({ result }) => result.status === 'rejected')
      .map(({ result, model }) => {
        const error = describeFailure(result.reason);
        console.error(`${model} failed:`, error);
        return { model, error };
      });

    if (!results.length) throw new Error('All models failed');

    const spread = getSpreadSignal(results);
    const perspective_consensus = getPerspectiveConsensus(results);

    const dimensions = ['consensus','source_quality','evidence_strength','bias_framing','consistency','constructive_value'];
    const dimension_spreads = dimensions.map(dim => {
      const vals = results.map(r => r.scores?.[dim] || 0);
      return {
        dimension: dim,
        spread: Math.max(...vals) - Math.min(...vals),
        average: Math.round(vals.reduce((a,b)=>a+b,0) / vals.length),
      };
    }).sort((a,b) => b.spread - a.spread);

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        models: results,
        spread,
        perspective_consensus,
        dimension_spreads,
        most_contested: dimension_spreads[0],
        models_count: results.length,
        models_expected: MODEL_NAMES.length,
        models_missing,
      }),
    };

  } catch(err) {
    console.error('analyze-multi error:', err);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: err.message }),
    };
  }
};
