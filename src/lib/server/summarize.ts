import Anthropic from '@anthropic-ai/sdk';
import { ANTHROPIC_API_KEY } from '$app/env/private';

const MODEL = 'claude-haiku-5-5';

const SYSTEM = `Du sammanfattar jobbannonser och artiklar för ett nyhetsbrev till juniora utvecklare.
Skriv 2–3 meningar på svenska. Berätta vad som är intressant för en junior utvecklare.
Använd bara fakta som står i texten du får. Hitta aldrig på detaljer.
Svara bara med sammanfattningen, utan rubrik eller inledning.`;

let client: Anthropic | undefined;

export async function summarize(text: string): Promise<string> {
	client ??= new Anthropic({ apiKey: ANTHROPIC_API_KEY });
	const response = await client.messages.create({
		model: MODEL,
		max_tokens: 2000,
		output_config: { effort: 'low' },
		system: SYSTEM,
		messages: [{ role: 'user', content: text }]
	});

	if (response.stop_reason === 'refusal' || response.stop_reason === 'max_tokens') {
		throw new Error(`Summary stopped early: ${response.stop_reason}`);
	}
	const summary = response.content
		.flatMap((block) => (block.type === 'text' ? block.text : []))
		.join('')
		.trim();
	if (!summary) throw new Error('Summary came back empty');
	return summary;
}
