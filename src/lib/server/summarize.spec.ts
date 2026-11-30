import { beforeEach, describe, expect, it, vi } from 'vitest';

const create = vi.fn();

vi.mock('$app/env/private', () => ({ ANTHROPIC_API_KEY: 'test-key' }));
vi.mock('@anthropic-ai/sdk', () => ({
	default: class {
		messages = { create };
	}
}));

const { summarize } = await import('./summarize.ts');

function reply(stop_reason: string, text = 'En kort sammanfattning.') {
	return { stop_reason, content: [{ type: 'text', text }] };
}

beforeEach(() => {
	create.mockReset();
});

describe('summarize', () => {
	it('returns the text Claude wrote', async () => {
		create.mockResolvedValue(reply('end_turn', '  En kort sammanfattning.  '));
		await expect(summarize('Annonstext')).resolves.toBe('En kort sammanfattning.');
	});

	it.each(['refusal', 'max_tokens'])('fails on stop_reason %s', async (stopReason) => {
		create.mockResolvedValue(reply(stopReason));
		await expect(summarize('Annonstext')).rejects.toThrow(stopReason);
	});

	it('fails when the API call fails', async () => {
		create.mockRejectedValue(new Error('overloaded'));
		await expect(summarize('Annonstext')).rejects.toThrow('overloaded');
	});
});
