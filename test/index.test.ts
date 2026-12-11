import assert from 'node:assert/strict'
import test from 'node:test'
import { PeleError } from 'pele'
import { rehype } from 'rehype'
import rehypeStringify from 'rehype-stringify'
import remarkParse from 'remark-parse'
import remarkRehype from 'remark-rehype'
import { unified } from 'unified'
import rehypePele from '../src/index.ts'

test('renders Mermaid fences to inline SVG with unique IDs', () => {
  const diagram = `\`\`\`mermaid
flowchart LR
  accTitle: Pipeline
  A[Markdown] --> B[SVG]
\`\`\``
  const markdown = `${diagram}

${diagram}

\`\`\`js
console.log('hello')
\`\`\``
  const file = unified()
    .use(remarkParse)
    .use(remarkRehype)
    .use(rehypePele)
    .use(rehypeStringify)
    .processSync(markdown)

  const html = String(file)
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1])
  const labels = [...html.matchAll(/\saria-labelledby="([^"]+)"/g)].map((match) => match[1])
  assert.equal((html.match(/<svg\b/g) ?? []).length, 2)
  assert.equal((html.match(/<svg\b[^>]*\sdata-rehype-pele=""/g) ?? []).length, 2)
  assert.match(html, /viewBox="/)
  assert.match(html, />Markdown</)
  assert.equal(new Set(ids).size, 2)
  assert.deepEqual(labels, ids)
  assert.doesNotMatch(html, /language-mermaid/)
  assert.match(html, /<pre><code class="language-js">/)
  assert.equal(file.messages.length, 0)
})

test('forwards Pele render options', () => {
  const input = `<pre class="mermaid">flowchart LR
  accTitle: Diagram with an image
  A@{ img: "https://example.org/image.png", label: "Image", w: 32, h: 32 } --&gt; B</pre>`
  const processor = rehype().data('settings', { fragment: true })

  assert.match(String(processor().use(rehypePele).processSync(input)), /<image\b/)

  const file = processor().use(rehypePele, {
    renderOptions: { images: false },
    idPrefix: 'example',
  }).processSync(input)

  assert.match(String(file), /aria-labelledby="example-1-title"/)
  assert.doesNotMatch(String(file), /<image\b/)
  assert.equal(file.messages.length, 0)

  const limited = processor().use(rehypePele, {
    renderOptions: { outputLimit: 50 },
  }).processSync(input)

  assert.match(String(limited), /^<pre class="mermaid">/)
  assert.equal(limited.messages.length, 1)
  const cause = limited.messages[0]?.cause
  assert.ok(cause instanceof PeleError)
  assert.equal(cause.code, 'limit')
})

test('keeps SVG IDs and references distinct across merged documents', () => {
  const input = `<pre class="mermaid">flowchart LR
  accTitle: Traffic
  A --&gt; B</pre>
<pre class="mermaid">sankey-beta
A,B,1
B,C,2</pre>`
  const processor = rehype().data('settings', { fragment: true }).use(rehypePele, {
    idPrefix: (file) => file.stem ?? 'rehype-pele',
  })
  const first = processor.processSync({ path: 'post-a.html', value: input })
  const second = processor.processSync({ path: 'post-b.html', value: input })
  const merged = `${first}\n${second}`
  const diagrams = merged.match(/<svg\b[\s\S]*?<\/svg>/g) ?? []
  const ids = [...merged.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1])

  assert.equal(diagrams.length, 4)
  assert.deepEqual(ids.filter((id) => id?.endsWith('-title')), [
    'post-a-1-title',
    'post-b-1-title',
  ])
  assert.equal(new Set(ids).size, ids.length)

  const sankeyDiagrams = diagrams.filter((svg) => svg.includes('<linearGradient '))
  assert.equal(sankeyDiagrams.length, 2)

  for (const svg of sankeyDiagrams) {
    const gradientIds = [...svg.matchAll(/<linearGradient\b[^>]*\sid="([^"]+)"/g)].map((match) => match[1])
    const references = [...svg.matchAll(/url\(#([^)]+)\)/g)].map((match) => match[1])

    assert.ok(gradientIds.length > 0)
    assert.deepEqual(new Set(references), new Set(gradientIds))
  }
})

test('keeps invalid diagrams and renders subsequent HTML blocks', () => {
  const input = `<pre class="mermaid">invalid diagram</pre>
<pre class="note mermaid">flowchart LR
  A --&gt; B</pre>
<pre><code class="language-mermaid">flowchart LR
  C --&gt; D</code></pre>
<pre>Example: <code class="language-mermaid">flowchart LR
  A --&gt; B</code></pre>`
  const file = rehype().data('settings', { fragment: true }).use(rehypePele).processSync(input)

  const html = String(file)
  assert.match(html, /<pre class="mermaid">invalid diagram<\/pre>\n<svg\b/)
  assert.equal((html.match(/<svg\b/g) ?? []).length, 2)
  assert.match(html, /<pre>Example: <code class="language-mermaid">/)
  assert.equal(file.messages.length, 1)
  const [message] = file.messages
  assert.ok(message)
  assert.equal(message.source, 'rehype-pele')
  assert.equal(message.line, 1)
})
