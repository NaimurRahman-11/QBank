# প্রশ্নল্যাব — Enriching All 10th–50th BCS Questions with Gemini API

This script ([enrich_with_gemini.mjs](./enrich_with_gemini.mjs)) generates accurate, zero-boilerplate **Bengali 4-option reasoning**, explanations, shortcuts, and trap notes for all remaining **4,859** BCS Preliminary questions (`10th–50th`).

- **Already curated (preserved automatically):** 151 questions (`10th BCS`, `চর্যাপদ ও প্রাচীন যুগ`, `বাগধারা, প্রবাদ ও এককথায় প্রকাশ`, English `Spelling`).
- **Resumable:** saves after every batch to `scripts/curated_overrides.json` — stop anytime with `Ctrl+C` and re-run to continue right where you left off.
- **Safe:** never commits your API key; reads `GEMINI_API_KEY` from your terminal environment only.

## Quick Start (Windows PowerShell)

```powershell
# 1. Set your Gemini API key (only for this terminal session)
$env:GEMINI_API_KEY="YOUR_GEMINI_API_KEY"

# 2. Preview how many questions will be processed (no API call)
node scripts/enrich_with_gemini.mjs --dry-run

# 3. Test quality on 12 questions from 50th BCS
node scripts/enrich_with_gemini.mjs --edition=50 --limit=12

# 4. Run high-ROI batches first
node scripts/enrich_with_gemini.mjs --repeats-only
node scripts/enrich_with_gemini.mjs --edition=50
node scripts/enrich_with_gemini.mjs --topic="সমাস"

# 5. Or enrich the entire remaining archive (10th–50th BCS)
node scripts/enrich_with_gemini.mjs
```

## After Running

```powershell
npm run build
git add public/data/bcs scripts/curated_overrides.json
git commit -m "feat: enrich BCS questions with 4-option Bengali analysis"
git push origin main
vercel --prod --yes
```

## Useful Flags

| Flag | Default | Description |
| --- | --- | --- |
| `--dry-run` | off | Show plan without calling the API |
| `--edition=50` | all | Process a single BCS edition |
| `--editions=50,49,48` | all | Process specific editions |
| `--topic="সমাস"` | all | Process a single chapter topic |
| `--subject=bangla` | all | Process a single subject |
| `--repeats-only` | off | Process only verified multi-BCS repeats |
| `--limit=20` | unlimited | Cap how many questions to process |
| `--batch=6` | `6` | Questions per API request (1–12) |
| `--concurrency=2` | `2` | Parallel requests (1–4) |
| `--model=gemini-3.5-flash-lite` | `gemini-3.5-flash-lite` | Gemini model ID |
| `--apply-only` | off | Merge existing `curated_overrides.json` into `public/data/bcs/*.json` without calling API |
