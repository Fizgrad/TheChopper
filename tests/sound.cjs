const { readFileSync } = require('node:fs')
const { runInNewContext } = require('node:vm')
const assert = require('node:assert/strict')
const {
  courseKeys,
  voices,
  impactSamples,
  impactKey,
  aiFeed,
  sampleRate,
  playImpact,
  recordedPCM,
  playCrowd,
} = runInNewContext(
  ['model.js', 'engine.js', 'assets/recordings.js', 'sound.js']
    .map((f) => readFileSync(f, 'utf8'))
    .join('\n') +
    '\n;({courseKeys, voices, impactSamples, impactKey, aiFeed, sampleRate, playImpact, recordedPCM, playCrowd})',
  { atob },
)
const keys = [...courseKeys, ' ', 'net', 'table', 'toss']
const sounds = Object.fromEntries(keys.map((k) => [k, impactSamples(k)]))
function rms(key, fromMs, toMs) {
  const a = sounds[key].slice((fromMs * sampleRate) / 1000, (toMs * sampleRate) / 1000)
  return Math.sqrt(a.reduce((n, x) => n + x * x, 0) / a.length)
}
for (const k of keys) {
  assert(voices[k])
  const a = sounds[k]
  assert(a.every(Number.isFinite), k)
  assert.equal(Math.abs(a[0]), 0)
  assert.equal(Math.abs(a.at(-1)), 0)
  assert(Math.max(...a.map(Math.abs)) < 1, k)
  assert(rms(k, 0, 6) > 0.04, k)
  assert(rms(k, 180, 219) < 0.002, k)
  assert.equal(impactKey({ key: k }), k)
}
assert.equal(new Set(keys.map((k) => Buffer.from(sounds[k].buffer).toString('base64'))).size, keys.length)
assert(rms('x', 0, 10) > rms('l', 0, 10))
assert(rms('l', 0, 10) > rms('j', 0, 10))
assert(rms('j', 0, 10) > rms('u', 0, 10))
assert(rms('h', 25, 55) > 2 * rms('k', 25, 55))
assert(rms('c', 30, 60) > 2 * rms('i', 30, 60))
assert.notDeepEqual(impactSamples('j', '长胶'), impactSamples('j', '反胶'))
assert.notDeepEqual(impactSamples('i', '生胶'), impactSamples('i', '反胶'))
assert.equal(impactKey(aiFeed('爆冲')), 'l')
assert.equal(impactKey({ ...aiFeed('削球'), back: true }), 'j')
assert.equal(impactKey(aiFeed('平击')), 'b')
assert.equal(impactKey({ ...aiFeed('爆冲'), overhead: true }), 'x')
assert.doesNotThrow(() => playImpact('j'))
assert.doesNotThrow(() => playCrowd('cheer'))
for (const key of keys) {
  const takes = key === 'table' ? 4 : 3
  const unique = new Set()
  for (let i = 0; i < takes; i++) {
    const pcm = impactSamples(key, '', i)
    assert(pcm.every((x) => Number.isFinite(x) && Math.abs(x) < 1))
    unique.add(Buffer.from(pcm.buffer).toString('base64'))
  }
  assert.equal(unique.size, takes)
}
let duration = 0
for (const id of ['clap', 'cheer', 'roar']) {
  const clip = recordedPCM(id)
  assert.equal(clip[0], 0)
  assert.equal(clip.at(-1), 0)
  assert(clip.every((x) => Math.abs(x) < 1))
  assert(clip.length / 22050 > duration)
  assert(clip.some((x) => x > 0.4))
  duration = clip.length / 22050
}
assert.equal(impactKey({ serving: true, voice: '2' }), '2')
assert.equal(impactKey({ stroke: 'touch', depth: 0.22 }), 'u')
assert.equal(impactKey({ stroke: 'punch' }), 'b')
assert.equal(impactKey({ stroke: 'lob', chance: true }), 'o')
assert.equal(impactKey({ stroke: 'drive', counter: true }), 'l')
assert.equal(impactKey({ stroke: 'chop', back: true }), 'j')
assert.equal(impactKey({ stroke: 'chop', back: false }), 'c')
assert.equal(impactKey({ stroke: 'side' }), 'h')
assert.equal(impactKey({ stroke: 'block' }), 'y')
assert.equal(impactKey({ stroke: 'loop' }), 'p')
console.log('✓ 24 组动作音色的实录轮换、力度、衰减、胶皮差异、三档观众声与无音频设备降级')
