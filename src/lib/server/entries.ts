import type { Article } from './articles.ts';
import type { LinkedInAd } from './linkedin.ts';
import type { JobAd } from './platsbanken.ts';
import type { Prisma } from './prisma/client';

export function jobAdSummary(
	job: Pick<JobAd, 'occupation' | 'title' | 'employer' | 'location'>
): string {
	let summary = job.occupation || job.title;
	if (job.employer) summary += ` hos ${job.employer}`;
	if (job.location) summary += ` i ${job.location}`;
	return summary;
}

export function jobAdEntry(job: JobAd, position: number): Prisma.EntryCreateWithoutNewsletterInput {
	return {
		type: 'AD',
		position,
		title: job.title,
		link: job.url,
		summary: jobAdSummary(job),
		source: 'Platsbanken',
		jobAd: {
			create: {
				platsbankenId: job.id,
				employer: job.employer,
				location: job.location,
				regionId: job.regionId,
				occupation: job.occupation,
				publishedAt: job.publishedAt,
				applicationDeadline: job.applicationDeadline
			}
		}
	};
}

export function linkedInAdEntry(
	ad: LinkedInAd,
	position: number
): Prisma.EntryCreateWithoutNewsletterInput {
	const { url, title, employer, location, regionId, text, applicationDeadline } = ad;
	return {
		type: 'AD',
		position,
		title,
		link: url,
		summary: text ?? jobAdSummary({ title, employer, location, occupation: '' }),
		source: 'LinkedIn',
		jobAd: {
			create: {
				platsbankenId: null,
				employer,
				location,
				regionId,
				occupation: '',
				publishedAt: '',
				applicationDeadline
			}
		}
	};
}

export function articleEntry(
	article: Article,
	position: number
): Prisma.EntryCreateWithoutNewsletterInput {
	return {
		type: 'ARTICLE',
		position,
		title: article.title,
		link: article.link,
		summary: article.summary,
		source: article.source
	};
}
