#!/usr/bin/env node
/**
 * প্রশ্নল্যাব (ProshnoLab) — Resumable Gemini API 4-Option Bengali Enrichment Pipeline
 *
 * Enriches all remaining BCS Preliminary questions (10th–50th) with accurate,
 * zero-boilerplate, option-by-option Bengali reasoning, shortcuts & trap analysis.
 *
 * Zero external dependencies — uses Node 20+ built-in fetch().
 *
 * Usage:
 *   $env:GEMINI_API_KEY="YOUR_KEY"
 *   node scripts/enrich_with_gemini.mjs --dry-run
 *   node scripts/enrich_with_gemini.mjs --edition=50 --limit=20
 *   node scripts/enrich_with_gemini.mjs --repeats-only
 *   node scripts/enrich_with_gemini.mjs --edition=50
 *   node scripts/enrich_with_gemini.mjs                 # enriches ALL remaining 4,859 Qs
 *   node scripts/enrich_with_gemini.mjs --apply-only    # merges saved overrides into JSONs
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'public', 'data', 'bcs');
const MANIFEST_PATH = path.join(DATA_DIR, 'manifest.json');
const OVERRIDES_PATH = path.join(__dirname, 'curated_overrides.json');

// --- Parse CLI Args ---
const args = process.argv.slice(2);
const getFlag = (name) => args.includes(`--${name}`);
const getOpt = (name, def) => {
  const pref = `--${name}=`;
  const found = args.find((a) => a.startsWith(pref));
  return found ? found.slice(pref.length) : def;
};

const DRY_RUN = getFlag('dry-run');
const APPLY_ONLY = getFlag('apply-only');
const FORCE = getFlag('force');
const REPEATS_ONLY = getFlag('repeats-only');
const MODEL = getOpt('model', process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite');
const BATCH_SIZE = Math.max(1, Math.min(10, Number(getOpt('batch', '6'))));
const CONCURRENCY = Math.max(1, Math.min(4, Number(getOpt('concurrency', '1'))));
const DELAY_MS = Math.max(0, Number(getOpt('delay', '4500')));
const LIMIT = Number(getOpt('limit', '0'));
const EDITION_FILTER = getOpt('edition', '')
  ? new Set([Number(getOpt('edition', ''))])
  : getOpt('editions', '')
  ? new Set(
      getOpt('editions', '')
        .split(',')
        .map((n) => Number(n.trim()))
        .filter((n) => !Number.isNaN(n))
    )
  : null;
const TOPIC_FILTER = getOpt('topic', '').trim();
const SUBJECT_FILTER = getOpt('subject', '').trim();

const API_KEY = process.env.GEMINI_API_KEY || '';

function loadJson(p, fallback) {
  if (!fs.existsSync(p)) return fallback;
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function saveJsonAtomic(p, data) {
  const tmp = `${p}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, p);
}

const BANNED_PHRASES = [
  'এখানে সঠিক নয়',
  'এখানে সঠিক নয়',
  'বিকল্প অপশন',
  'অন্য কোনো বিসিএস',
  'বিস্তারিত বিশ্লেষণ ও অন্যান্য বিসিএস',
];

function validateEntry(entry, q) {
  if (!entry || typeof entry !== 'object') return 'missing entry object';
  if (typeof entry.explanation !== 'string' || entry.explanation.trim().length < 20) {
    return 'explanation too short';
  }
  if (!entry.options || typeof entry.options !== 'object') return 'missing options map';

  const serialized = JSON.stringify(entry);
  if (serialized.includes('\uFFFD')) return 'contains broken unicode U+FFFD';
  for (const phrase of BANNED_PHRASES) {
    if (serialized.includes(phrase)) return `contains boilerplate phrase: ${phrase}`;
  }

  for (let i = 0; i < 4; i++) {
    const o = entry.options[String(i)];
    if (!o || typeof o !== 'object') return `missing option ${i}`;
    if (typeof o.identity !== 'string' || o.identity.trim().length < 2) {
      return `option ${i} identity too short`;
    }
    if (typeof o.reason !== 'string' || o.reason.trim().length < 10) {
      return `option ${i} reason too short`;
    }
    const validVerdicts = new Set(['correct', 'trap', 'wrong', 'disputed']);
    if (!validVerdicts.has(o.verdict)) return `option ${i} invalid verdict`;
    if (!q.isCancelled && i === q.correctIndex && o.verdict !== 'correct') {
      o.verdict = 'correct';
    }
    if (!q.isCancelled && i !== q.correctIndex && o.verdict === 'correct') {
      o.verdict = 'wrong';
    }
  }
  return null;
}

function buildPrompt(batch) {
  const items = batch.map((q) => ({
    id: q.id,
    exam: q.examId,
    subject: q.subject,
    topic: q.topic,
    question: q.question,
    isCancelled: Boolean(q.isCancelled),
    correctIndex: q.correctIndex,
    options: q.options.map((o, idx) => ({ index: idx, label: o.label, text: o.text })),
    existingExplanation: q.analysisDepth === 'full' ? q.explanation : '',
    repeatedIn: q.repeatedIn || [],
  }));

  return `You are a senior BCS Preliminary exam mentor in Bangladesh.
Generate accurate, textbook-grade, zero-boilerplate **Bengali** explanations for EVERY question AND ALL 4 options below.

STRICT RULES:
1. Write ALL prose in clear, natural, eye-soothing **Bengali** (keep actual English exam words/quotes in English when discussing English questions, grammar, or spellings).
2. NEVER use generic filler or repeating boilerplate such as "এখানে সঠিক নয়", "বিকল্প অপশন", or "উত্তরসূচি অনুযায়ী সঠিক".
3. For EVERY wrong option:
   - "identity": concisely define what that person/word/term/place/formula/concept ACTUALLY is in real life (or the exact spelling/grammar error).
   - "reason": clearly explain WHY it is incorrect in the context of this question (and for vocabulary/spelling/idioms/math/science, explain the actual meaning, rule, or step-by-step calculation).
   - Mark the most tempting distractor as "trap" and the rest as "wrong".
4. For the correct option ("verdict": "correct"):
   - "identity": concise Bengali definition/role/meaning of the correct option.
   - "reason": clear explanation of WHY it answers the question accurately.
   - Optional "extraFact": one genuinely high-yield, verified BCS fact (omit if unsure — NEVER fabricate facts or fake BCS exam numbers!).
5. Keep factual accuracy 100% strict. For math, show concise step-by-step solution inside "explanation" and a short formula/trick inside "shortcut".
6. Return ONLY a JSON object mapping each question "id" to:
{
  "explanation": "core Bengali explanation (2-4 crisp sentences)",
  "shortcut": "short memorable tip or formula in Bengali (or empty string)",
  "questionAnalysis": "1-2 sentences on the trap/exam trend",
  "options": {
    "0": { "verdict": "correct|trap|wrong|disputed", "identity": "...", "reason": "...", "extraFact": "..." },
    "1": { ... },
    "2": { ... },
    "3": { ... }
  }
}

QUESTIONS TO ANALYZE:
${JSON.stringify(items, null, 2)}`;
}

const OPTION_SCHEMA = {
  type: 'OBJECT',
  properties: {
    verdict: { type: 'STRING', enum: ['correct', 'trap', 'wrong', 'disputed'] },
    identity: { type: 'STRING' },
    reason: { type: 'STRING' },
    extraFact: { type: 'STRING' },
  },
  required: ['verdict', 'identity', 'reason'],
};

function buildResponseSchema(batch) {
  const properties = {};
  const required = [];
  for (const q of batch) {
    required.push(q.id);
    properties[q.id] = {
      type: 'OBJECT',
      properties: {
        explanation: { type: 'STRING' },
        shortcut: { type: 'STRING' },
        questionAnalysis: { type: 'STRING' },
        options: {
          type: 'OBJECT',
          properties: {
            '0': OPTION_SCHEMA,
            '1': OPTION_SCHEMA,
            '2': OPTION_SCHEMA,
            '3': OPTION_SCHEMA,
          },
          required: ['0', '1', '2', '3'],
        },
      },
      required: ['explanation', 'questionAnalysis', 'options'],
    };
  }
  return { type: 'OBJECT', properties, required };
}

class QuotaExhaustedError extends Error {
  constructor(message) {
    super(message);
    this.name = 'QuotaExhaustedError';
  }
}

function parseRetryDelayMs(res, errBodyText, attempt) {
  const retryAfter = res.headers.get('retry-after');
  if (retryAfter) {
    const secs = Number(retryAfter);
    if (Number.isFinite(secs) && secs > 0) return Math.min(120000, Math.ceil(secs * 1000) + 1000);
  }
  // Google API JSON often includes details[].retryDelay like "42s" or "18.5s"
  const m = String(errBodyText || '').match(/"retryDelay"\s*:\s*"([0-9.]+)s"/i);
  if (m) {
    const secs = Number(m[1]);
    if (Number.isFinite(secs) && secs > 0) return Math.min(120000, Math.ceil(secs * 1000) + 1500);
  }
  if (res.status === 429) {
    // Rate limits (RPM/TPM) reset per minute — use patient backoff
    const steps = [15000, 30000, 45000, 60000, 60000];
    return steps[Math.min(attempt - 1, steps.length - 1)] + Math.floor(Math.random() * 1500);
  }
  return Math.min(30000, 2000 * 2 ** attempt) + Math.floor(Math.random() * 800);
}

function isDailyQuotaExhausted(errBodyText) {
  const s = String(errBodyText || '');
  return /PerDay|requests per day|GenerateRequestsPerDay|daily quota|limit:\s*0\b/i.test(s);
}

function shortApiError(errBodyText) {
  try {
    const parsed = JSON.parse(errBodyText);
    const msg = parsed?.error?.message || errBodyText;
    return String(msg).replace(/\s+/g, ' ').slice(0, 180);
  } catch {
    return String(errBodyText || '').replace(/\s+/g, ' ').slice(0, 180);
  }
}

async function callGemini(batch, attempt = 1) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;
  const body = {
    contents: [{ role: 'user', parts: [{ text: buildPrompt(batch) }] }],
    generationConfig: {
      temperature: 0.2,
      responseMimeType: 'application/json',
      responseSchema: buildResponseSchema(batch),
    },
  };

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': API_KEY,
    },
    body: JSON.stringify(body),
  });

  if (res.status === 429 || res.status === 503 || res.status === 500) {
    const errText = await res.text().catch(() => '');
    if (res.status === 429 && isDailyQuotaExhausted(errText)) {
      throw new QuotaExhaustedError(
        `Daily Gemini quota reached (HTTP 429): ${shortApiError(errText)}`
      );
    }
    const maxAttempts = res.status === 429 ? 6 : 5;
    if (attempt >= maxAttempts) {
      throw new Error(
        `Gemini API HTTP ${res.status} after ${attempt} attempts${errText ? `: ${shortApiError(errText)}` : ''}`
      );
    }
    const waitMs = parseRetryDelayMs(res, errText, attempt);
    const reason = res.status === 429 ? 'rate limit' : 'server busy';
    console.warn(
      `  [retry ${attempt}/${maxAttempts}] HTTP ${res.status} (${reason}) — waiting ${Math.round(waitMs / 1000)}s...`
    );
    await new Promise((r) => setTimeout(r, waitMs));
    return callGemini(batch, attempt + 1);
  }

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API HTTP ${res.status}: ${errText.slice(0, 300)}`);
  }

  const json = await res.json();
  const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) throw new Error('Empty Gemini response candidate');
  try {
    return JSON.parse(rawText);
  } catch (parseErr) {
    if (attempt < 3) {
      console.warn(`  [retry ${attempt}] Malformed JSON (${parseErr.message.slice(0, 60)}) — retrying...`);
      await new Promise((r) => setTimeout(r, 1200 * attempt));
      return callGemini(batch, attempt + 1);
    }
    throw parseErr;
  }
}

function applyOverridesToPublicData(manifest, overrides) {
  let updatedQs = 0;
  let totalCurated = 0;

  for (const ed of manifest.editions) {
    const edPath = path.join(DATA_DIR, `bcs-${ed.number}.json`);
    const qs = loadJson(edPath, []);
    let changed = false;

    for (const q of qs) {
      const ov = overrides[q.id];
      if (ov && (FORCE || q.analysisDepth !== 'curated' || ov.source === 'handcrafted')) {
        const nextOptions = q.options.map((o, idx) => {
          const ovOpt = ov.options?.[String(idx)];
          if (!ovOpt) return o;
          return {
            label: o.label,
            text: o.text,
            verdict: q.isCancelled ? 'disputed' : ovOpt.verdict,
            identity: ovOpt.identity,
            reason: ovOpt.reason,
            ...(ovOpt.extraFact || o.extraFact ? { extraFact: ovOpt.extraFact || o.extraFact } : {}),
          };
        });
        q.options = nextOptions;
        if (ov.explanation) q.explanation = ov.explanation;
        if (ov.shortcut) q.shortcut = ov.shortcut;
        if (ov.questionAnalysis) q.questionAnalysis = ov.questionAnalysis;
        q.analysisDepth = 'curated';
        changed = true;
        updatedQs++;
      }
      if (q.analysisDepth === 'curated') totalCurated++;
    }

    if (changed) {
      fs.writeFileSync(edPath, JSON.stringify(qs));
    }
    ed.withExplanationCount = qs.filter(
      (q) => q.analysisDepth === 'curated' || q.analysisDepth === 'full'
    ).length;
    ed.analysisLevel =
      totalCurated === manifest.totalQuestions || qs.every((q) => q.analysisDepth === 'curated')
        ? 'curated'
        : ed.withExplanationCount >= qs.length * 0.8
        ? 'full'
        : 'smart';
  }

  manifest.totalWithExplanation = manifest.editions.reduce(
    (s, e) => s + e.withExplanationCount,
    0
  );
  manifest.generatedAt = new Date().toISOString();
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2));
  console.log(`\nApplied overrides -> updated: ${updatedQs} | total curated now: ${totalCurated}/${manifest.totalQuestions}`);
}

async function main() {
  const manifest = loadJson(MANIFEST_PATH, null);
  if (!manifest) throw new Error(`Missing ${MANIFEST_PATH}`);

  const overrides = loadJson(OVERRIDES_PATH, {});
  console.log(`Loaded ${Object.keys(overrides).length} existing overrides from scripts/curated_overrides.json`);

  if (APPLY_ONLY) {
    applyOverridesToPublicData(manifest, overrides);
    return;
  }

  // Gather candidate questions
  const candidates = [];
  for (const ed of manifest.editions) {
    if (EDITION_FILTER && !EDITION_FILTER.has(ed.number)) continue;
    const qs = loadJson(path.join(DATA_DIR, `bcs-${ed.number}.json`), []);
    for (const q of qs) {
      if (REPEATS_ONLY && !(q.repeatedIn && q.repeatedIn.length > 1)) continue;
      if (SUBJECT_FILTER && q.subject !== SUBJECT_FILTER) continue;
      if (TOPIC_FILTER && q.topic !== TOPIC_FILTER) continue;
      if (!FORCE && (q.analysisDepth === 'curated' || overrides[q.id])) continue;
      candidates.push(q);
    }
  }

  // Process newest editions first (highest BCS relevance)
  candidates.sort((a, b) => {
    const ea = Number(a.examId.replace('bcs-', '')) || 0;
    const eb = Number(b.examId.replace('bcs-', '')) || 0;
    return eb - ea || a.number - b.number;
  });

  const target = LIMIT > 0 ? candidates.slice(0, LIMIT) : candidates;
  const batches = [];
  for (let i = 0; i < target.length; i += BATCH_SIZE) {
    batches.push(target.slice(i, i + BATCH_SIZE));
  }

  console.log(
    `Plan: ${target.length} questions in ${batches.length} batches (batch=${BATCH_SIZE}, concurrency=${CONCURRENCY}, delay=${DELAY_MS}ms, model=${MODEL})`
  );

  if (DRY_RUN) {
    console.log('Dry run complete. Re-run without --dry-run (with GEMINI_API_KEY set) to enrich.');
    return;
  }

  if (!API_KEY) {
    console.error('\nERROR: GEMINI_API_KEY is not set.');
    console.error('Set it first in PowerShell:');
    console.error('  $env:GEMINI_API_KEY="YOUR_GEMINI_API_KEY"');
    console.error('Then run e.g.:');
    console.error('  node scripts/enrich_with_gemini.mjs --edition=50 --limit=12\n');
    process.exit(1);
  }

  let completedBatches = 0;
  let savedCount = 0;
  let failedCount = 0;
  let nextIdx = 0;
  let stopForQuota = false;

  async function worker() {
    while (nextIdx < batches.length && !stopForQuota) {
      const idx = nextIdx++;
      const batch = batches[idx];
      const label = batch.map((q) => q.id).join(', ');
      try {
        const result = await callGemini(batch);
        let batchOk = 0;
        for (const q of batch) {
          const entry = result[q.id];
          const err = validateEntry(entry, q);
          if (err) {
            console.warn(`  [skip ${q.id}] validation failed: ${err}`);
            failedCount++;
            continue;
          }
          overrides[q.id] = {
            analysisDepth: 'curated',
            explanation: entry.explanation.trim(),
            ...(entry.shortcut ? { shortcut: String(entry.shortcut).trim() } : {}),
            ...(entry.questionAnalysis
              ? { questionAnalysis: String(entry.questionAnalysis).trim() }
              : {}),
            options: entry.options,
          };
          batchOk++;
          savedCount++;
        }
        completedBatches++;
        saveJsonAtomic(OVERRIDES_PATH, overrides);
        console.log(
          `[${completedBatches}/${batches.length}] Saved ${batchOk}/${batch.length} (${label}) | Total overrides: ${Object.keys(overrides).length}`
        );
      } catch (e) {
        if (e instanceof QuotaExhaustedError) {
          stopForQuota = true;
          console.error(`\n[STOP] ${e.message}`);
          console.error(
            'Stopping cleanly so progress is preserved. Resume after your daily quota resets (progress is saved automatically).\n'
          );
          break;
        }
        failedCount += batch.length;
        completedBatches++;
        console.error(`[${completedBatches}/${batches.length}] Batch failed (${label}): ${e.message}`);
      }
      if (DELAY_MS > 0 && nextIdx < batches.length && !stopForQuota) {
        await new Promise((r) => setTimeout(r, DELAY_MS));
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, batches.length) }, worker));

  console.log(`\nFinished API run -> saved: ${savedCount} | skipped/failed: ${failedCount}${stopForQuota ? ' (paused: daily quota exhausted)' : ''}`);
  if (savedCount > 0) {
    applyOverridesToPublicData(manifest, overrides);
    console.log('\nNext step: run `npm run build`, then commit/push & deploy with `vercel --prod --yes`.');
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
