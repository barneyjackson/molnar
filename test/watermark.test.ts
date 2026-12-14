import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { defineAlgorithm } from '../src/core/algorithm.ts'
import { UsageError } from '../src/core/errors.ts'
import { parseImageSpec, type ImageSpecInput } from '../src/core/params.ts'
import { renderSvg, resolveSpec } from '../src/core/render.ts'
import { el, svgDocument } from '../src/lib/svg.ts'
import { molnar, tempDir } from './helpers.ts'

const plain = defineAlgorithm({
  id: 'plain',
  version: 1,
  description: 'A background.',
  motifs: ['plain'],
  render: ({ width, height, palette }) =>
    svgDocument(width, height, [el('rect', { width, height, fill: palette.background })]),
})

const MARK =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 50"><path d="M0 0H200V50H0Z" fill="#fff"/></svg>\n'

function markDir(mark = MARK): string {
  const dir = tempDir()
  writeFileSync(join(dir, 'mark.svg'), mark)
  return dir
}

const render = (dir: string, input: Partial<ImageSpecInput>) =>
  renderSvg(parseImageSpec({ slug: 'marked', ...input }), plain, { cwd: dir })

const image = (svg: string) => svg.match(/<image [^>]*>/)?.[0] ?? ''
const attribute = (tag: string, name: string) => tag.match(new RegExp(` ${name}="([^"]*)"`))?.[1]

test('a watermark sits in the bottom-right corner, small and faint, by default', async () => {
  const tag = image(await render(markDir(), { watermark: 'mark.svg' }))
  // 9% of 1200 wide at the mark's 4:1 ratio, 3% of the short side in from each edge.
  assert.equal(attribute(tag, 'width'), '108')
  assert.equal(attribute(tag, 'height'), '27')
  assert.equal(attribute(tag, 'x'), '1073.1')
  assert.equal(attribute(tag, 'y'), '584.1')
  assert.equal(attribute(tag, 'opacity'), '0.35')
  assert.match(attribute(tag, 'href') ?? '', /^data:image\/svg\+xml;base64,/)
})

test('a watermark can be placed, sized and faded', async () => {
  const svg = await render(markDir(), {
    watermark: { src: 'mark.svg', position: 'top-left', width: 0.2, opacity: 0.8, margin: 0 },
  })
  const tag = image(svg)
  assert.deepEqual(
    ['x', 'y', 'width', 'height', 'opacity'].map((name) => attribute(tag, name)),
    ['0', '0', '240', '60', '0.8'],
  )
})

test('the watermark is drawn over every effect', async () => {
  const svg = await render(markDir(), {
    watermark: 'mark.svg',
    effects: { vignette: true, grain: true },
  })
  assert.ok(svg.lastIndexOf('<image ') > svg.lastIndexOf('molnar-grain'))
})

test('false turns a watermark off', async () => {
  assert.doesNotMatch(await render(markDir(), { watermark: false }), /<image /)
})

test('a missing or unusable watermark file is a usage error', async () => {
  await assert.rejects(render(markDir(), { watermark: 'nope.svg' }), (error: Error) => {
    assert.ok(error instanceof UsageError)
    assert.match(error.message, /watermark: .*nope\.svg/)
    return true
  })
  const dir = markDir('<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0H1"/></svg>')
  await assert.rejects(render(dir, { watermark: 'mark.svg' }), /watermark: .*viewBox/)
})

test('a watermark with no width or height is a usage error', async () => {
  for (const box of ['0 0 0 50', '0 0 200 0', '0 0 -200 50']) {
    const dir = markDir(MARK.replace('0 0 200 50', box))
    await assert.rejects(render(dir, { watermark: 'mark.svg' }), (error: Error) => {
      assert.ok(error instanceof UsageError, box)
      assert.match(error.message, /watermark: .*viewBox/)
      return true
    })
  }
})

test('the sidecar records the watermark file and its hash, and a changed file regenerates', async () => {
  const dir = markDir()
  const run = () =>
    molnar(
      ['generate', 'marked', '-f', 'svg', '-o', dir, '--watermark', join(dir, 'mark.svg')],
      dir,
    )
  assert.equal(run().status, 0)
  const spec = JSON.parse(readFileSync(join(dir, 'marked.molnar.json'), 'utf8')).spec
  assert.equal(spec.watermark.src, join(dir, 'mark.svg'))
  assert.match(spec.watermark.sha256, /^[0-9a-f]{64}$/)
  assert.equal(spec.watermark.svg, undefined, 'the file itself stays out of the sidecar')
  assert.match(run().stdout, /unchanged/)
  writeFileSync(join(dir, 'mark.svg'), MARK.replace('#fff', '#000'))
  assert.match(run().stdout, /written .*marked\.svg/)
})

test('resolving a spec without a watermark leaves it out', async () => {
  const resolved = await resolveSpec(parseImageSpec({ slug: 'plain' }), plain)
  assert.equal(resolved.watermark, undefined)
})
