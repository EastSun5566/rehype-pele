import assert from 'node:assert/strict'
import test from 'node:test'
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
  assert.match(html, /viewBox="/)
  assert.match(html, />Markdown</)
  assert.equal(new Set(ids).size, 2)
  assert.deepEqual(labels, ids)
  assert.doesNotMatch(html, /language-mermaid/)
  assert.match(html, /<pre><code class="language-js">/)
  assert.equal(file.messages.length, 0)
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
