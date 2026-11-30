import { fail } from '@sveltejs/kit';
import { parseRegions } from '#lib/regions.ts';
import { isValidEmail, normalizeEmail, subscribe } from '#lib/server/subscribe.ts';
import type { Actions } from './$types';

export const actions = {
	subscribe: async ({ request, url }) => {
		const data = await request.formData();
		const raw = data.get('email');
		const typed = typeof raw === 'string' ? raw : '';
		const email = normalizeEmail(typed);
		const regions = parseRegions(data.getAll('region'));

		if (!isValidEmail(email)) {
			return fail(400, {
				email: typed,
				regions,
				error: 'Skriv en hel e-postadress, till exempel namn@exempel.se.'
			});
		}

		try {
			await subscribe(email, url.origin, regions);
		} catch (error) {
			console.error('Subscribe failed', error);
			return fail(500, {
				email: typed,
				regions,
				error: 'Något gick fel. Försök igen om en stund.'
			});
		}

		return { success: true };
	}
} satisfies Actions;
