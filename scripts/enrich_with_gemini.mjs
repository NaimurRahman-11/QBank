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
const STATUS_ONLY = getFlag('status');
const FORCE = getFlag('force');
const REPEATS_ONLY = getFlag('repeats-only');
const PRIMARY_MODEL = getOpt('model', process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite');
const FALLBACK_MODELS = getOpt(
  'models',
  process.env.GEMINI_MODELS || `${PRIMARY_MODEL},gemini-3.1-flash-lite,gemini-3.5-flash,gemini-2.5-flash-lite`
)
  .split(',')
  .map((m) => m.trim())
  .filter(Boolean);
const MODEL_CHAIN = [...new Set([PRIMARY_MODEL, ...FALLBACK_MODELS])];
const MODEL = MODEL_CHAIN[0];
const BATCH_SIZE = Math.max(1, Math.min(10, Number(getOpt('batch', '6'))));
const CONCURRENCY = Math.max(1, Math.min(4, Number(getOpt('concurrency', '1'))));
const DELAY_MS = Math.max(0, Number(getOpt('delay', '5000')));
const LIMIT = Number(getOpt('limit', '0'));
const TIMEOUT_MS = Math.max(15000, Number(getOpt('timeout', '45000')));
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

// Track models that are permanently unavailable (404) or daily-exhausted (PerDay 429) in this run
const disabledModels = new Set();
const modelCooldownUntil = new Map();

function pickAvailableModels() {
  return MODEL_CHAIN.filter((m) => !disabledModels.has(m));
}

async function callSingleModel(modelName, batch, parseAttempt = 1) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent`;
  const body = {
    contents: [{ role: 'user', parts: [{ text: buildPrompt(batch) }] }],
    generationConfig: {
      temperature: 0.2,
      responseMimeType: 'application/json',
      responseSchema: buildResponseSchema(batch),
    },
  };

  let res;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': API_KEY,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (netErr) {
    return { ok: false, kind: 'transient', status: 0, waitMs: 6000, message: netErr?.message || 'network timeout' };
  }

  if (res.status === 404) {
    const errText = await res.text().catch(() => '');
    disabledModels.add(modelName);
    return { ok: false, kind: 'disabled', status: 404, waitMs: 0, message: shortApiError(errText) || 'model not found' };
  }

  if (res.status === 429) {
    const errText = await res.text().catch(() => '');
    if (isDailyQuotaExhausted(errText)) {
      disabledModels.add(modelName);
      return { ok: false, kind: 'daily_quota', status: 429, waitMs: 0, message: shortApiError(errText) };
    }
    const waitMs = parseRetryDelayMs(res, errText, 1);
    modelCooldownUntil.set(modelName, Date.now() + waitMs);
    return { ok: false, kind: 'rate_limit', status: 429, waitMs, message: shortApiError(errText) || 'rate limited' };
  }

  if (res.status === 503 || res.status === 500 || res.status === 502 || res.status === 504) {
    const errText = await res.text().catch(() => '');
    const waitMs = 15000 + Math.floor(Math.random() * 2000);
    modelCooldownUntil.set(modelName, Date.now() + waitMs);
    return { ok: false, kind: 'transient', status: res.status, waitMs, message: shortApiError(errText) || 'server busy' };
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Gemini API HTTP ${res.status} (${modelName}): ${shortApiError(errText)}`);
  }

  const json = await res.json();
  const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    return { ok: false, kind: 'bad_json', status: 200, waitMs: 1500, message: 'Empty Gemini response candidate' };
  }
  try {
    return { ok: true, data: JSON.parse(rawText), model: modelName };
  } catch (parseErr) {
    if (parseAttempt < 2) {
      await new Promise((r) => setTimeout(r, 1200));
      return callSingleModel(modelName, batch, parseAttempt + 1);
    }
    return { ok: false, kind: 'bad_json', status: 200, waitMs: 1000, message: parseErr.message.slice(0, 80) };
  }
}

async function callGemini(batch) {
  let round = 0;
  const maxRounds = 3;
  let lastErr = 'all models failed';

  while (round < maxRounds) {
    const available = pickAvailableModels();
    if (available.length === 0) {
      throw new QuotaExhaustedError(
        `All configured Gemini models hit daily quota or are unavailable (${MODEL_CHAIN.join(', ')})`
      );
    }

    // Prefer models that aren't currently cooling down
    const now = Date.now();
    const ready = available.filter((m) => (modelCooldownUntil.get(m) || 0) <= now);
    const ordered = ready.length > 0 ? ready : [...available].sort((a, b) => (modelCooldownUntil.get(a) || 0) - (modelCooldownUntil.get(b) || 0));

    let shortestWait = 60000;
    for (const modelName of ordered) {
      const waitLeft = (modelCooldownUntil.get(modelName) || 0) - Date.now();
      if (waitLeft > 0 && ready.length === 0) {
        shortestWait = Math.min(shortestWait, waitLeft);
        continue;
      }
      const res = await callSingleModel(modelName, batch);
      if (res.ok) return res;
      lastErr = `${modelName} HTTP ${res.status}: ${res.message}`;
      if (res.kind === 'disabled') {
        console.warn(`  [model disabled] ${modelName} (404 unavailable) — falling back...`);
        continue;
      }
      if (res.kind === 'daily_quota') {
        console.warn(`  [model quota] ${modelName} daily quota hit — switching model...`);
        continue;
      }
      if (res.kind === 'bad_json') {
        const err = new Error(lastErr);
        err.code = 'BAD_JSON';
        throw err;
      }
      shortestWait = Math.min(shortestWait, res.waitMs || 15000);
      console.warn(`  [${modelName}] HTTP ${res.status || 'ERR'} (${res.kind}) — trying next model...`);
    }

    if (pickAvailableModels().length === 0) {
      throw new QuotaExhaustedError(
        `All configured Gemini models hit daily quota or are unavailable (${MODEL_CHAIN.join(', ')})`
      );
    }
    round++;
    if (round < maxRounds) {
      const waitMs = Math.min(65000, Math.max(8000, shortestWait + 1000));
      console.warn(`  [cooldown ${round}/${maxRounds - 1}] All models busy — waiting ${Math.round(waitMs / 1000)}s...`);
      await new Promise((r) => setTimeout(r, waitMs));
    }
  }

  throw new Error(lastErr);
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

  if (STATUS_ONLY) {
    const byEd = [];
    const bySubj = {};
    let total = 0;
    let curated = 0;
    for (const ed of manifest.editions) {
      const qs = loadJson(path.join(DATA_DIR, `bcs-${ed.number}.json`), []);
      let c = 0;
      for (const q of qs) {
        total++;
        const isCur = q.analysisDepth === 'curated' || Boolean(overrides[q.id]);
        if (isCur) { c++; curated++; }
        bySubj[q.subject] = bySubj[q.subject] || { done: 0, total: 0 };
        bySubj[q.subject].total++;
        if (isCur) bySubj[q.subject].done++;
      }
      byEd.push({ ed: ed.number, done: c, total: qs.length, left: qs.length - c });
    }
    const pct = total ? ((curated / total) * 100).toFixed(1) : '0.0';
    console.log(`\nCurated: ${curated}/${total} (${pct}%) | Left: ${total - curated}`);
    console.log(`Completed editions: ${byEd.filter((x) => x.left === 0).sort((a, b) => b.ed - a.ed).map((x) => `${x.ed}th`).join(', ') || 'none'}`);
    console.log('\nBy subject:');
    for (const [s, v] of Object.entries(bySubj).sort((a, b) => (b[1].total - b[1].done) - (a[1].total - a[1].done))) {
      console.log(`  ${s.padEnd(14)} ${String(v.done).padStart(4)}/${String(v.total).padStart(4)} (left: ${v.total - v.done})`);
    }
    console.log('\nIncomplete editions (newest first):');
    for (const e of byEd.sort((a, b) => b.ed - a.ed).filter((x) => x.left > 0)) {
      console.log(`  ${String(e.ed).padStart(2)}th BCS: ${String(e.done).padStart(3)}/${String(e.total).padStart(3)} (left: ${e.left})`);
    }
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
    `Plan: ${target.length} questions in ${batches.length} batches (batch=${BATCH_SIZE}, concurrency=${CONCURRENCY}, delay=${DELAY_MS}ms, models=${MODEL_CHAIN.join(' -> ')})`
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
    console.error('  node scripts/enrich_with_gemini.mjs --edition=41\n');
    process.exit(1);
  }

  let completedBatches = 0;
  let savedCount = 0;
  let failedCount = 0;
  let stopForQuota = false;
  let interrupted = false;
  let adaptiveDelay = DELAY_MS;
  const totalPlanned = batches.length;
  const queue = batches.map((items, i) => ({ items, pass: 1, origIdx: i + 1 }));

  const onSigint = () => {
    if (interrupted) process.exit(130);
    interrupted = true;
    console.warn('\n[Ctrl+C] Stopping gracefully after current call and applying saved overrides...');
  };
  process.on('SIGINT', onSigint);

  async function processQueueItem(item) {
    const { items: batch, pass } = item;
    const label = batch.map((q) => q.id).join(', ');
    try {
      const { data: result, model: usedModel } = await callGemini(batch);
      let batchOk = 0;
      for (const q of batch) {
        const entry = result[q.id];
        const err = validateEntry(entry, q);
        if (err) {
          if (batch.length > 1) {
            queue.push({ items: [q], pass: pass + 1, origIdx: item.origIdx });
            console.warn(`  [re-queue ${q.id}] validation failed (${err}) — will retry solo`);
          } else {
            console.warn(`  [skip ${q.id}] validation failed: ${err}`);
            failedCount++;
          }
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
      if (pass === 1) completedBatches++;
      saveJsonAtomic(OVERRIDES_PATH, overrides);
      // Gradually relax adaptive delay back down toward baseline after success
      adaptiveDelay = Math.max(DELAY_MS, Math.round(adaptiveDelay * 0.85));
      console.log(
        `[${Math.min(completedBatches, totalPlanned)}/${totalPlanned}${pass > 1 ? ' retry' : ''}] Saved ${batchOk}/${batch.length} via ${usedModel} (${label}) | Total overrides: ${Object.keys(overrides).length}`
      );
    } catch (e) {
      if (e instanceof QuotaExhaustedError) {
        stopForQuota = true;
        console.error(`\n[STOP] ${e.message}`);
        console.error(
          'Stopping cleanly — all progress is saved & applied automatically. Resume after quota resets.\n'
        );
        return;
      }
      // Auto-split on bad JSON so one weird question never fails the whole batch
      if (e.code === 'BAD_JSON' && batch.length > 1) {
        const mid = Math.ceil(batch.length / 2);
        console.warn(`  [auto-split] JSON error on (${label}) — splitting into ${mid} + ${batch.length - mid}`);
        queue.push({ items: batch.slice(0, mid), pass: pass + 1, origIdx: item.origIdx });
        queue.push({ items: batch.slice(mid), pass: pass + 1, origIdx: item.origIdx });
        return;
      }
      // Re-queue transient server failures once for an automatic second pass
      if (pass === 1 && !interrupted) {
        adaptiveDelay = Math.min(20000, Math.max(adaptiveDelay + 2500, 8000));
        console.warn(`  [re-queue] (${label}) temporarily failed (${e.message}) — retrying at end (delay=${adaptiveDelay}ms)`);
        queue.push({ items: batch, pass: 2, origIdx: item.origIdx });
        return;
      }
      failedCount += batch.length;
      if (pass === 1) completedBatches++;
      console.error(`[FAIL] (${label}): ${e.message}`);
    }
  }

  async function worker() {
    while (queue.length > 0 && !stopForQuota && !interrupted) {
      const item = queue.shift();
      if (!item) break;
      await processQueueItem(item);
      if (adaptiveDelay > 0 && queue.length > 0 && !stopForQuota && !interrupted) {
        await new Promise((r) => setTimeout(r, adaptiveDelay));
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, Math.max(1, batches.length)) }, worker));
  process.off('SIGINT', onSigint);

  console.log(
    `\nFinished API run -> saved: ${savedCount} | skipped/failed: ${failedCount}${stopForQuota ? ' (paused: daily quota exhausted)' : interrupted ? ' (paused: interrupted)' : ''}`
  );
  if (savedCount > 0) {
    applyOverridesToPublicData(manifest, overrides);
    console.log('\nNext step: run `npm run build`, then commit/push & deploy with `vercel --prod --yes`.');
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
