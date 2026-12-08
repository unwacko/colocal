import axe from "axe-core";

/**
 * Runs an axe-core WCAG 2.1 A/AA audit on a rendered container and returns
 * readable violations. Colour contrast is skipped because jsdom has no layout
 * or computed styles; contrast was checked manually against the design tokens.
 */
export async function auditA11y(container: Element): Promise<string[]> {
  const results = await axe.run(container, {
    runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"] },
    rules: { "color-contrast": { enabled: false }, region: { enabled: false } },
  });
  return results.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length} node(s))`);
}
