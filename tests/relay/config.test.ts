import { describe, expect, it } from 'vitest';
import relayConfigText from '../../relay/wrangler.jsonc?raw';
import gameConfigText from '../../wrangler.jsonc?raw';
import deployText from '../../.github/workflows/deploy.yml?raw';
import ciText from '../../.github/workflows/ci.yml?raw';

// specs/023-relay-online SC-005, contracts/workflows.md, research.md R10: the relay's Worker
// config, the game's config and the workflows that deploy them, read as text (no new dependency).

const RELAY_URL = 'wss://blocky-survivors-relay.dudusotero.workers.dev';

/** JSONC to JSON: drops `//` and block comments outside strings, then trailing commas. */
function parseJsonc(text: string): unknown {
  let out = '';
  let inString = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inString) {
      out += c;
      if (c === '\\') out += text[++i] ?? '';
      else if (c === '"') inString = false;
    } else if (c === '"') {
      inString = true;
      out += c;
    } else if (c === '/' && text[i + 1] === '/') {
      while (i < text.length && text[i] !== '\n') i++;
      out += '\n';
    } else if (c === '/' && text[i + 1] === '*') {
      i = text.indexOf('*/', i + 2) + 1;
    } else {
      out += c;
    }
  }
  return JSON.parse(out.replace(/,(\s*[}\]])/g, '$1'));
}

/** The text of one workflow step, from its `- name:` line to the next step or the file's end. */
function step(workflow: string, name: string): string {
  const lines = workflow.split('\n');
  const start = lines.findIndex((l) => new RegExp(`^\\s*- name: ${name}\\s*$`).test(l));
  if (start < 0) return '';
  const end = lines.findIndex((l, i) => i > start && /^\s*- (name|uses):/.test(l));
  return lines.slice(start, end < 0 ? lines.length : end).join('\n');
}

function stepIndex(workflow: string, name: string): number {
  return workflow.split('\n').findIndex((l) => new RegExp(`^\\s*- name: ${name}\\s*$`).test(l));
}

describe('relay/wrangler.jsonc', () => {
  const config = parseJsonc(relayConfigText) as Record<string, unknown>;

  it('names the relay Worker with one SQLite Durable Object class', () => {
    expect(config.name).toBe('blocky-survivors-relay');
    const migrations = config.migrations as { new_sqlite_classes?: string[] }[];
    expect(migrations.some((m) => (m.new_sqlite_classes ?? []).includes('RelayRooms'))).toBe(true);
  });

  it('keeps observability and logs off, has no previews and admits deployed origins', () => {
    expect(config.observability).toEqual({ enabled: false, logs: { enabled: false } });
    expect(config.preview_urls).toBe(false);
    expect((config.vars as Record<string, unknown>).RELAY_MODE).toBe('deployed');
  });
});

describe('wrangler.jsonc (game)', () => {
  it('has no Worker script', () => {
    const config = parseJsonc(gameConfigText) as Record<string, unknown>;
    expect(config.name).toBe('blocky-survivors');
    expect('main' in config).toBe(false);
  });
});

describe('.github/workflows/deploy.yml', () => {
  it('is triggered only by a published release', () => {
    const on = deployText.slice(deployText.search(/^on:/m), deployText.search(/^permissions:/m));
    expect(on.replace(/\s+/g, ' ').trim()).toBe('on: release: types: [published]');
  });

  it('builds with the relay address, then deploys the relay, then deploys the game', () => {
    const build = stepIndex(deployText, 'Build');
    const relay = stepIndex(deployText, 'Deploy relay');
    const game = stepIndex(deployText, 'Deploy');
    expect(build).toBeGreaterThan(stepIndex(deployText, 'Install'));
    expect(relay).toBeGreaterThan(build);
    expect(game).toBeGreaterThan(relay);
    expect(step(deployText, 'Deploy relay')).toMatch(
      /run: pnpm exec wrangler deploy --config relay\/wrangler\.jsonc\s*$/,
    );
    expect(step(deployText, 'Build')).toContain(`VITE_RELAY_URL: ${RELAY_URL}`);
  });
});

describe('.github/workflows/ci.yml', () => {
  it('builds with the relay address and still uploads the PR preview', () => {
    expect(step(ciText, 'Build')).toContain(`VITE_RELAY_URL: ${RELAY_URL}`);
    expect(step(ciText, 'Preview')).toContain(
      'pnpm exec wrangler versions upload --preview-alias "pr-$PR"',
    );
  });
});

describe('workflows', () => {
  it('pass no --var to wrangler', () => {
    expect(deployText).not.toMatch(/--var\b/);
    expect(ciText).not.toMatch(/--var\b/);
  });
});
