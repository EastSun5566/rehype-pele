# rehype-pele

[![npm version](https://img.shields.io/npm/v/rehype-pele)](https://www.npmjs.com/package/rehype-pele)

Render Mermaid code blocks to inline SVG with [Pele](https://github.com/obsidianmd/pele) and [rehype](https://github.com/rehypejs/rehype).

## Usage

Requires Node.js 24 or later. Install the packages used in the example.

```sh
pnpm add rehype-pele rehype-stringify remark-parse remark-rehype unified
```

Save the example as `example.mjs` and run it with `node example.mjs`.

```js
import rehypePele from "rehype-pele";
import rehypeStringify from "rehype-stringify";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";

const file = unified()
  .use(remarkParse)
  .use(remarkRehype)
  .use(rehypePele)
  .use(rehypeStringify).processSync(`\`\`\`mermaid
flowchart LR
  A[Markdown] --> B[SVG]
\`\`\``);

console.log(String(file));
```

The plugin replaces `<pre class="mermaid">` and `<pre><code class="language-mermaid">` blocks with `<svg>` elements. It runs synchronously in Node.js and needs no browser. If Pele rejects a diagram, the plugin keeps the original code block and adds a warning to `file.messages`.
