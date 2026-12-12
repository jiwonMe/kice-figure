// Local capture styling only. Do not substitute the artwork's print fonts.
import assert from 'node:assert/strict'

export async function useStudioFont(page) {
  await page.addStyleTag({
    content: `
    :root, html.dark { --font: "Toss Product Sans", sans-serif !important; }
    .top, .library, .wire-menu, .sheet, .tabs, .right, .left, [role="menu"] {
      font-family: var(--font);
    }
  `,
  })
  await page.evaluate(() => document.fonts.ready)
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('DOM.enable')
  await cdp.send('CSS.enable')
  const { root } = await cdp.send('DOM.getDocument')
  for (const selector of ['.top .brand b', '.launch button']) {
    const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector })
    const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId })
    console.log(
      selector,
      fonts.map((font) => font.postScriptName),
    )
    assert(
      fonts.some((font) => font.postScriptName.startsWith('TossProductSans-')),
      'Install Toss Product Sans before capturing.',
    )
  }
  await cdp.detach()
}
