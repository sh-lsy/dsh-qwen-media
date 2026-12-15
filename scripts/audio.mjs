// dsh-qwen-media text-to-speech (Token Plan, DashScope protocol, synchronous).
// Usage: node audio.mjs --text <text> [--voice longanhuan_v3.6] [--format mp3] [--sample-rate 22050]
// (--check/--doctor/--stats/--version/--dry-run supported)
import path from 'node:path';
import { AUDIO_MODELS, SkillError, resolveKey, outDir, stamp, fail, apiJson, download, ledgerAppend, parseArgs, commonEntry, redact } from './lib.mjs';

const FORMATS = ['mp3', 'wav', 'pcm', 'opus'];
const BOOLS = ['dry-run', 'check', 'doctor', 'stats', 'version'];
const ENDPOINT = '/api/v1/services/audio/tts/SpeechSynthesizer';

async function main() {
  const args = parseArgs(process.argv.slice(2), { booleans: BOOLS });
  const { key, base } = await commonEntry(args);
  const model = args.model || 'qwen-audio-3.0-tts-plus';
  if (!AUDIO_MODELS.includes(model)) {
    throw new SkillError('PARAMS', `Unknown audio model "${model}". Personal Token Plan supports: ${AUDIO_MODELS.join(', ')}. See references/models.md.`, 6);
  }
  if (!args.text || !args.text.trim()) throw new SkillError('PARAMS', '--text is required.', 6);
  const format = String(args.format || 'mp3').toLowerCase();
  if (!FORMATS.includes(format)) throw new SkillError('PARAMS', `format must be one of: ${FORMATS.join(', ')}.`, 6);
  const sampleRate = parseInt(args['sample-rate'] || '22050', 10);
  if (!Number.isFinite(sampleRate) || sampleRate <= 0) throw new SkillError('PARAMS', '--sample-rate must be a positive integer.', 6);
  const voice = args.voice || 'longanhuan_v3.6';
  const body = { model, input: { text: args.text, voice, format, sample_rate: sampleRate } };
  if (args['dry-run']) {
    process.stdout.write(JSON.stringify({ dryRun: true, model, endpoint: base + ENDPOINT, body }, null, 2) + '\n');
    process.exit(0);
  }
  const res = await apiJson(base, key, ENDPOINT, { method: 'POST', body, timeoutMs: 300000 });
  const out = res.json.output || {};
  const url = out.audio && out.audio.url;
  if (!url) throw new SkillError('API_ERROR', 'No audio URL in response: ' + redact(JSON.stringify(res.json).slice(0, 400), key), 4);
  const dir = outDir(args);
  const dest = path.join(dir, `${model}_${stamp()}.${format}`);
  await download(url, dest, key);
  ledgerAppend(dir, { kind: 'audio', model, usage: res.json.usage || null, files: [dest], voice, format, sample_rate: sampleRate });
  process.stdout.write(JSON.stringify({ ok: true, model, files: [dest], voice, format, sample_rate: sampleRate, usage: res.json.usage || null }, null, 2) + '\n');
}

main().catch((e) => { let key = null; try { key = resolveKey().key; } catch { /* ignore */ } fail(e, key); });
