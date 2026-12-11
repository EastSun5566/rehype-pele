import type { Element, Root } from 'hast'
import type { Plugin } from 'unified'
import { fromHtml } from 'hast-util-from-html'
import { toString } from 'hast-util-to-string'
import { PeleError, render } from 'pele'
import { SKIP, visit } from 'unist-util-visit'

function hasClass(element: Element, name: string): boolean {
  const className = element.properties.className
  return Array.isArray(className) && className.includes(name)
}

function getDiagramSource(pre: Element): string | undefined {
  if (hasClass(pre, 'mermaid')) return toString(pre)

  const children = pre.children.filter((child) => child.type !== 'text' || child.value.trim() !== '')
  const [code] = children
  if (
    children.length === 1 &&
    code?.type === 'element' &&
    code.tagName === 'code' &&
    hasClass(code, 'language-mermaid')
  ) {
    return toString(code)
  }
}

const rehypePele: Plugin<[], Root> = () => {
  return (tree, file) => {
    let diagramCount = 0

    visit(tree, 'element', (node, index, parent) => {
      if (node.tagName !== 'pre' || index === undefined || !parent) return

      const source = getDiagramSource(node)
      if (source === undefined) return

      diagramCount += 1
      let svg: string
      try {
        svg = render(source, { idPrefix: `rehype-pele-${diagramCount}` }).svg
      } catch (error) {
        if (!(error instanceof PeleError)) throw error
        file.message(error.message, {
          cause: error,
          place: node.position,
          source: 'rehype-pele',
          ruleId: 'render',
        })
        return SKIP
      }

      const [diagram] = fromHtml(svg, { fragment: true }).children
      if (diagram?.type !== 'element' || diagram.tagName !== 'svg') {
        throw new Error('Pele did not produce an SVG element')
      }

      // Remove offsets from the generated markup before reusing the source position.
      visit(diagram, (child) => {
        delete child.position
      })
      if (node.position) diagram.position = node.position
      parent.children[index] = diagram
      return SKIP
    })
  }
}

export default rehypePele
