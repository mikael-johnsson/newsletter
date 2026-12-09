import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import LinkedInJobForm from './LinkedInJobForm.svelte';

describe('LinkedInJobForm', () => {
	it('keeps typed values and shows the error after a failed submit', async () => {
		const screen = await render(LinkedInJobForm, {
			values: {
				url: 'https://example.se/job',
				title: 'Junior utvecklare',
				employer: '',
				region: 'CifL_Rzy_Mku',
				deadline: '',
				text: ''
			},
			errors: { url: 'Fel länk.', employer: 'Skriv arbetsgivaren.' }
		});

		await expect.element(screen.getByText('Fel länk.')).toBeVisible();
		await expect.element(screen.getByText('Skriv arbetsgivaren.')).toBeVisible();
		await expect
			.element(screen.getByLabelText('Länk till annonsen'))
			.toHaveAttribute('aria-invalid', 'true');
		await expect.element(screen.getByLabelText('Tjänst')).toHaveValue('Junior utvecklare');
		await expect.element(screen.getByLabelText('Ort')).toHaveValue('CifL_Rzy_Mku');
	});
});
