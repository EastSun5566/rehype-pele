# rehype-pele

[![npm version](https://img.shields.io/npm/v/rehype-pele)](https://www.npmjs.com/package/rehype-pele)

Render Mermaid code blocks to inline SVG with [Pele](https://github.com/obsidianmd/pele) and [rehype](https://github.com/rehypejs/rehype).

## Usage

Requires Node.js 24 or later. To run the example from this checkout, run `pnpm install` and `pnpm build` with pnpm 12. Save the example as a `.js` file in this directory and run it with `node`.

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
