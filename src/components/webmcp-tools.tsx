'use client';

import { useEffect } from 'react';
import { faqs } from '@/lib/faq';
import { siteConfig } from '@/lib/site-config';

// WebMCP (proposed web standard): exposes read-only in-page tools to browser
// agents. Renders nothing and is a no-op in browsers without the API.

type WebMcpTool = {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations?: { readOnlyHint?: boolean };
  execute: () => Promise<{ content: { type: 'text'; text: string }[] }>;
};

type ModelContext = {
  registerTool: (tool: WebMcpTool, options?: { signal?: AbortSignal }) => void;
  unregisterTool?: (name: string) => void;
};

const textResult = (data: unknown) => ({
  content: [{ type: 'text' as const, text: JSON.stringify(data, null, 2) }],
});

const tools: WebMcpTool[] = [
  {
    name: 'get_faq',
    description:
      'Returns every question and answer from the Coed Lax ATX FAQ: format, rules, skill level, cost, gear, and where and when games happen.',
    inputSchema: { type: 'object', properties: {} },
    annotations: { readOnlyHint: true },
    execute: async () => textResult(faqs),
  },
  {
    name: 'get_join_info',
    description:
      'Returns the links a player needs to join Coed Lax ATX pickup lacrosse in Austin, TX: liability waiver, rules doc, current event, store, and Instagram (where the field for each game is posted).',
    inputSchema: { type: 'object', properties: {} },
    annotations: { readOnlyHint: true },
    execute: async () =>
      textResult({
        name: siteConfig.name,
        description: siteConfig.description,
        areaServed: siteConfig.areaServed,
        waiver: siteConfig.links.waiver,
        rules: siteConfig.links.rules,
        event: `${siteConfig.url}${siteConfig.links.event}`,
        store: siteConfig.links.store,
        instagram: siteConfig.social.instagram,
        faq: `${siteConfig.url}/faq`,
      }),
  },
];

export function WebMcpTools() {
  useEffect(() => {
    const modelContext = ((
      document as unknown as { modelContext?: ModelContext }
    ).modelContext ??
      (navigator as unknown as { modelContext?: ModelContext })
        .modelContext) as ModelContext | undefined;
    if (!modelContext?.registerTool) return;

    const controller = new AbortController();
    const registered: string[] = [];
    for (const tool of tools) {
      try {
        modelContext.registerTool(tool, { signal: controller.signal });
        registered.push(tool.name);
      } catch {
        // Already registered or unsupported shape; leave the page unaffected.
      }
    }

    return () => {
      controller.abort();
      for (const name of registered) {
        try {
          modelContext.unregisterTool?.(name);
        } catch {
          // Already removed by the abort signal.
        }
      }
    };
  }, []);

  return null;
}
