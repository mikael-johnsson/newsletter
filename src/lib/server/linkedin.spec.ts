import { describe, expect, it } from 'vitest';
import { linkedInJobUrl, parseLinkedInAd } from './linkedin.ts';

function formData(fields: Record<string, string>) {
	const data = new FormData();
	for (const [name, value] of Object.entries(fields)) data.set(name, value);
	return data;
}

const valid = {
	url: 'https://www.linkedin.com/jobs/view/4012345678/?trackingId=abc&refId=x',
	title: ' Junior utvecklare ',
	employer: 'Acme AB',
	region: 'CifL_Rzy_Mku',
	deadline: '2027-01-31',
	text: ''
};

describe('linkedInJobUrl', () => {
	it('keeps only the ad path so the same ad is never added twice', () => {
		expect(linkedInJobUrl(valid.url)).toBe('https://www.linkedin.com/jobs/view/4012345678/');
		expect(linkedInJobUrl('https://se.linkedin.com/jobs/view/123')).toBe(
			'https://se.linkedin.com/jobs/view/123'
		);
	});

	it.each([
		'https://linkedin.com.evil.io/jobs/view/1',
		'https://evillinkedin.com/jobs/view/1',
		'http://www.linkedin.com/jobs/view/1',
		'https://www.linkedin.com/in/someone',
		'https://www.linkedin.com/jobs/view/',
		'javascript:alert(1)',
		'inte en länk'
	])('rejects %s', (url) => {
		expect(linkedInJobUrl(url)).toBeNull();
	});
});

describe('parseLinkedInAd', () => {
	it('accepts an ad and fills in city and deadline', () => {
		expect(parseLinkedInAd(formData(valid))).toEqual({
			ad: {
				url: 'https://www.linkedin.com/jobs/view/4012345678/',
				title: 'Junior utvecklare',
				employer: 'Acme AB',
				location: 'Stockholm',
				regionId: 'CifL_Rzy_Mku',
				text: null,
				applicationDeadline: '2027-01-31T23:59:59'
			}
		});
	});

	it('sends an ad without a city to every reader', () => {
		const result = parseLinkedInAd(formData({ ...valid, region: '', deadline: '' }));
		expect(result).toMatchObject({ ad: { regionId: null, location: '', applicationDeadline: '' } });
	});

	it('requires a LinkedIn link, a title and an employer, and keeps what was typed', () => {
		const result = parseLinkedInAd(
			formData({ ...valid, url: 'https://example.se/job', title: '', employer: ' ' })
		);
		expect(result).toMatchObject({
			values: { url: 'https://example.se/job', title: '', employer: '' },
			errors: { url: expect.any(String), title: expect.any(String), employer: expect.any(String) }
		});
	});

	it('rejects a city that is not in the list', () => {
		expect(parseLinkedInAd(formData({ ...valid, region: 'nope' }))).toMatchObject({
			errors: { region: expect.any(String) }
		});
	});
});
