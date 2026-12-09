import { REGIONS } from '../regions.ts';
import { TEXT_MAX, TITLE_MAX } from './own-post.ts';

export interface LinkedInAd {
	url: string;
	title: string;
	employer: string;
	location: string;
	regionId: string | null;
	text: string | null;
	applicationDeadline: string;
}

export interface LinkedInAdValues {
	url: string;
	title: string;
	employer: string;
	region: string;
	deadline: string;
	text: string;
}

export type LinkedInAdErrors = Partial<Record<keyof LinkedInAdValues | 'form', string>>;

export type ParsedLinkedInAd =
	{ ad: LinkedInAd } | { values: LinkedInAdValues; errors: LinkedInAdErrors };

// Drops tracking parameters so the same ad always gets the same link.
export function linkedInJobUrl(value: string): string | null {
	if (!URL.canParse(value)) return null;
	const { protocol, hostname, pathname, origin } = new URL(value);
	const isLinkedIn = hostname === 'linkedin.com' || hostname.endsWith('.linkedin.com');
	if (protocol !== 'https:' || !isLinkedIn || !/^\/jobs\/view\/[^/]+/.test(pathname)) return null;
	return origin + pathname;
}

export function parseLinkedInAd(formData: FormData): ParsedLinkedInAd {
	const field = (name: string) => {
		const value = formData.get(name);
		return typeof value === 'string' ? value.trim() : '';
	};
	const values: LinkedInAdValues = {
		url: field('url'),
		title: field('title'),
		employer: field('employer'),
		region: field('region'),
		deadline: field('deadline'),
		text: field('text')
	};
	const errors: LinkedInAdErrors = {};

	const url = linkedInJobUrl(values.url);
	if (!url) errors.url = 'Klistra in en länk till en annons, https://www.linkedin.com/jobs/view/…';

	if (!values.title) errors.title = 'Skriv en titel.';
	else if (values.title.length > TITLE_MAX) errors.title = `Högst ${TITLE_MAX} tecken.`;

	if (!values.employer) errors.employer = 'Skriv arbetsgivaren.';
	else if (values.employer.length > TITLE_MAX) errors.employer = `Högst ${TITLE_MAX} tecken.`;

	const region = REGIONS.find(({ id }) => id === values.region);
	if (values.region && !region) errors.region = 'Välj en ort i listan.';

	if (values.deadline && !/^\d{4}-\d{2}-\d{2}$/.test(values.deadline)) {
		errors.deadline = 'Skriv datumet som ÅÅÅÅ-MM-DD.';
	}

	if (values.text.length > TEXT_MAX) errors.text = `Högst ${TEXT_MAX} tecken.`;

	if (!url || Object.keys(errors).length > 0) return { values, errors };
	return {
		ad: {
			url,
			title: values.title,
			employer: values.employer,
			location: region?.label ?? '',
			regionId: region?.id ?? null,
			text: values.text || null,
			// Same zone-less format as Platsbanken, so the email shows "Sök senast …"
			applicationDeadline: values.deadline ? `${values.deadline}T23:59:59` : ''
		}
	};
}
