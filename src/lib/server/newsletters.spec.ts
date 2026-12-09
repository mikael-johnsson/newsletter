import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchArticleText, findArticle, type Article } from './articles.ts';
import { db } from './db.ts';
import { getJobAd, getJobAdText, type JobAd } from './platsbanken.ts';
import { summarize } from './summarize.ts';
import {
	addArticleToDraft,
	addJobAdToDraft,
	addLinkedInAdToDraft,
	addOwnPostToDraft,
	draftSubject,
	getCurrentDraft,
	getRecentlyUsed,
	isoWeek,
	markSent,
	removeEntryFromDraft,
	summarizeDraftEntry,
	updateDraftEntrySummary,
	type Draft
} from './newsletters.ts';

vi.mock('./db.ts', () => {
	const newsletter = { findFirst: vi.fn(), findMany: vi.fn(), create: vi.fn(), update: vi.fn() };
	return {
		db: {
			newsletter,
			entry: { deleteMany: vi.fn(), findFirst: vi.fn(), updateMany: vi.fn() },
			$transaction: vi.fn((run: (tx: unknown) => unknown) => run({ newsletter }))
		}
	};
});
vi.mock('./platsbanken.ts', () => ({ getJobAd: vi.fn(), getJobAdText: vi.fn() }));
vi.mock('./articles.ts', () => ({ findArticle: vi.fn(), fetchArticleText: vi.fn() }));
vi.mock('./summarize.ts', () => ({ summarize: vi.fn() }));

const findFirst = vi.mocked(db.newsletter.findFirst);
const create = vi.mocked(db.newsletter.create);
const update = vi.mocked(db.newsletter.update);
const deleteEntries = vi.mocked(db.entry.deleteMany);
const fetchAd = vi.mocked(getJobAd);
const lookUpArticle = vi.mocked(findArticle);
const findEntry = vi.mocked(db.entry.findFirst);
const updateEntries = vi.mocked(db.entry.updateMany);
const fetchAdText = vi.mocked(getJobAdText);
const fetchText = vi.mocked(fetchArticleText);
const summarizeText = vi.mocked(summarize);

const job: JobAd = {
	id: '31684195',
	title: 'Frontendutvecklare',
	employer: 'Adavo AB',
	location: 'Stockholm',
	regionId: 'CifL_Rzy_Mku',
	occupation: 'Frontend-utvecklare',
	publishedAt: '2026-11-04T12:32:47',
	applicationDeadline: '2027-05-03T23:59:59',
	url: 'https://arbetsformedlingen.se/platsbanken/annonser/31684195'
};

function draft(
	entries: { position: number; platsbankenId?: string; type?: string; link?: string }[] = []
) {
	return {
		id: 'draft-1',
		subject: 'Nyhetsbrev vecka 47 2026',
		status: 'DRAFT',
		entries: entries.map(({ position, platsbankenId, type, link }) => ({
			id: `entry-${position}`,
			position,
			type,
			link,
			jobAd: platsbankenId ? { platsbankenId } : null
		}))
	} as unknown as Draft;
}

beforeEach(() => {
	vi.clearAllMocks();
});

describe('draftSubject', () => {
	it('names the draft after the week it goes out, the week after it is created', () => {
		expect(draftSubject(new Date('2026-11-10T12:00:00Z'))).toBe('Nyhetsbrev vecka 47 2026');
	});

	it('rolls over into week 1 of the next year', () => {
		expect(draftSubject(new Date('2026-12-31T12:00:00Z'))).toBe('Nyhetsbrev vecka 1 2027');
	});
});

describe('isoWeek', () => {
	it('puts early January in the previous year’s last week when the ISO calendar does', () => {
		expect(isoWeek(new Date('2021-01-01T12:00:00Z'))).toEqual({ week: 53, year: 2020 });
	});
});

describe('getRecentlyUsed', () => {
	it('maps links from the latest non-draft issues to the newest issue that used them', async () => {
		vi.mocked(db.newsletter.findMany).mockResolvedValue([
			{ subject: 'Vecka 49', entries: [{ link: 'https://a' }, { link: null }] },
			{ subject: 'Vecka 48', entries: [{ link: 'https://a' }, { link: 'https://b' }] }
		] as never);

		expect(await getRecentlyUsed()).toEqual({ 'https://a': 'Vecka 49', 'https://b': 'Vecka 48' });
		expect(vi.mocked(db.newsletter.findMany).mock.calls[0][0]).toMatchObject({
			where: { status: { not: 'DRAFT' } },
			orderBy: { createdAt: 'desc' },
			take: 3
		});
	});
});

describe('getCurrentDraft', () => {
	it('returns the existing draft', async () => {
		findFirst.mockResolvedValue(draft());

		expect(await getCurrentDraft()).toMatchObject({ id: 'draft-1' });
		expect(create).not.toHaveBeenCalled();
	});

	it('creates a draft when there is none', async () => {
		findFirst.mockResolvedValue(null);

		await getCurrentDraft(new Date('2026-11-10T12:00:00Z'));

		expect(create.mock.calls[0][0].data).toEqual({ subject: 'Nyhetsbrev vecka 47 2026' });
	});
});

describe('addJobAdToDraft', () => {
	it('adds the ad after the last entry', async () => {
		findFirst.mockResolvedValue(draft([{ position: 0 }, { position: 1 }]));
		fetchAd.mockResolvedValue(job);

		expect(await addJobAdToDraft('31684195')).toBe('added');

		const { where, data } = update.mock.calls[0][0];
		expect(where).toEqual({ id: 'draft-1' });
		expect(data.entries).toMatchObject({
			create: { type: 'AD', position: 2, link: job.url, source: 'Platsbanken' }
		});
	});

	it('does not add the same ad twice', async () => {
		findFirst.mockResolvedValue(draft([{ position: 0, platsbankenId: '31684195' }]));

		expect(await addJobAdToDraft('31684195')).toBe('duplicate');
		expect(fetchAd).not.toHaveBeenCalled();
		expect(update).not.toHaveBeenCalled();
	});

	it('rejects an ad that no longer exists on Platsbanken', async () => {
		findFirst.mockResolvedValue(draft());
		fetchAd.mockResolvedValue(null);

		expect(await addJobAdToDraft('1')).toBe('not-found');
		expect(update).not.toHaveBeenCalled();
	});
});

describe('addLinkedInAdToDraft', () => {
	const ad = {
		url: 'https://www.linkedin.com/jobs/view/4012345678/',
		title: 'Junior utvecklare',
		employer: 'Acme AB',
		location: 'Stockholm',
		regionId: 'CifL_Rzy_Mku',
		text: null,
		applicationDeadline: ''
	};

	it('adds the ad last as a LinkedIn job ad without a Platsbanken id', async () => {
		findFirst.mockResolvedValue(draft([{ position: 0 }]));

		expect(await addLinkedInAdToDraft(ad)).toBe('added');
		expect(update.mock.calls[0][0].data.entries).toMatchObject({
			create: {
				type: 'AD',
				position: 1,
				link: ad.url,
				summary: 'Junior utvecklare hos Acme AB i Stockholm',
				source: 'LinkedIn',
				jobAd: { create: { platsbankenId: null, regionId: 'CifL_Rzy_Mku' } }
			}
		});
	});

	it('does not add the same link twice', async () => {
		findFirst.mockResolvedValue(draft([{ position: 0, type: 'AD', link: ad.url }]));

		expect(await addLinkedInAdToDraft(ad)).toBe('duplicate');
		expect(update).not.toHaveBeenCalled();
	});
});

describe('addArticleToDraft', () => {
	const article: Article = {
		title: 'Taming Typography',
		link: 'https://css-tricks.com/taming-typography/',
		summary: 'A modern CSS reset, step by step.',
		source: 'CSS-Tricks',
		publishedAt: '2026-11-10T16:42:18.000Z'
	};

	it('adds the article after the last entry with its source', async () => {
		findFirst.mockResolvedValue(draft([{ position: 0 }]));
		lookUpArticle.mockResolvedValue(article);

		expect(await addArticleToDraft(article.link)).toBe('added');

		expect(update.mock.calls[0][0].data.entries).toEqual({
			create: {
				type: 'ARTICLE',
				position: 1,
				title: article.title,
				link: article.link,
				summary: article.summary,
				source: 'CSS-Tricks'
			}
		});
	});

	it('does not add the same article twice', async () => {
		findFirst.mockResolvedValue({
			...draft(),
			entries: [{ id: 'entry-0', position: 0, type: 'ARTICLE', link: article.link, jobAd: null }]
		} as unknown as Draft);

		expect(await addArticleToDraft(article.link)).toBe('duplicate');
		expect(lookUpArticle).not.toHaveBeenCalled();
		expect(update).not.toHaveBeenCalled();
	});

	it('rejects an article that is no longer in the feeds', async () => {
		findFirst.mockResolvedValue(draft());
		lookUpArticle.mockResolvedValue(null);

		expect(await addArticleToDraft(article.link)).toBe('not-found');
		expect(update).not.toHaveBeenCalled();
	});
});

describe('addOwnPostToDraft', () => {
	it('adds an own post last as a free-hand entry', async () => {
		findFirst.mockResolvedValue(draft([{ position: 0 }]));

		await addOwnPostToDraft({ title: 'Veckans tips', url: null, text: 'Hej!' });

		expect(update.mock.calls[0][0].data.entries).toEqual({
			create: {
				type: 'FREEHAND',
				position: 1,
				title: 'Veckans tips',
				link: null,
				summary: 'Hej!',
				source: 'Från redaktören'
			}
		});
	});
});

describe('removeEntryFromDraft', () => {
	it('removes an entry only from a newsletter that is still a draft', async () => {
		deleteEntries.mockResolvedValue({ count: 1 });

		expect(await removeEntryFromDraft('entry-1')).toBe(true);
		expect(deleteEntries.mock.calls[0][0]).toEqual({
			where: { id: 'entry-1', newsletter: { status: 'DRAFT' } }
		});
	});

	it('reports nothing removed for an entry in a sent issue or an unknown id', async () => {
		deleteEntries.mockResolvedValue({ count: 0 });

		expect(await removeEntryFromDraft('sent-entry')).toBe(false);
	});
});

describe('summarizeDraftEntry', () => {
	const adText = 'Vi söker en junior frontendutvecklare. '.repeat(10);
	const adEntry = {
		id: 'entry-1',
		type: 'AD',
		title: 'Frontendutvecklare',
		link: job.url,
		summary: 'Frontend-utvecklare hos Adavo AB i Stockholm',
		jobAd: { platsbankenId: job.id, employer: 'Adavo AB' }
	};

	it('saves the summary on that entry, only while its issue is a draft', async () => {
		findEntry.mockResolvedValue(adEntry as never);
		fetchAdText.mockResolvedValue(adText);
		summarizeText.mockResolvedValue('Adavo söker en junior.');
		updateEntries.mockResolvedValue({ count: 1 });

		expect(await summarizeDraftEntry('entry-1')).toBe('summarized');
		expect(summarizeText.mock.calls[0][0]).toContain(adText);
		expect(updateEntries.mock.calls[0][0]).toEqual({
			where: { id: 'entry-1', newsletter: { status: 'DRAFT' } },
			data: { summary: 'Adavo söker en junior.' }
		});
	});

	it('keeps the old summary when the AI call fails', async () => {
		findEntry.mockResolvedValue(adEntry as never);
		fetchAdText.mockResolvedValue(adText);
		summarizeText.mockRejectedValue(new Error('Summary stopped early: refusal'));

		await expect(summarizeDraftEntry('entry-1')).rejects.toThrow('refusal');
		expect(updateEntries).not.toHaveBeenCalled();
	});

	it('does not touch an entry in a scheduled or sent issue', async () => {
		findEntry.mockResolvedValue(null);

		expect(await summarizeDraftEntry('sent-entry')).toBe('not-found');
		expect(findEntry.mock.calls[0][0]?.where).toMatchObject({ newsletter: { status: 'DRAFT' } });
		expect(summarizeText).not.toHaveBeenCalled();
		expect(updateEntries).not.toHaveBeenCalled();
	});

	it('falls back to the feed excerpt when the article page has no text', async () => {
		const excerpt = 'En lång ingress om CSS. '.repeat(10);
		findEntry.mockResolvedValue({
			id: 'entry-2',
			type: 'ARTICLE',
			title: 'Ny CSS',
			link: 'https://example.com/css',
			summary: excerpt,
			jobAd: null
		} as never);
		fetchText.mockResolvedValue('');
		summarizeText.mockResolvedValue('Om ny CSS.');
		updateEntries.mockResolvedValue({ count: 1 });

		expect(await summarizeDraftEntry('entry-2')).toBe('summarized');
		expect(summarizeText.mock.calls[0][0]).toContain(excerpt);
	});

	it('refuses to summarize a LinkedIn ad without looking it up', async () => {
		findEntry.mockResolvedValue({
			...adEntry,
			jobAd: { platsbankenId: null, employer: 'Acme AB' }
		} as never);

		expect(await summarizeDraftEntry('entry-1')).toBe('no-text');
		expect(fetchAdText).not.toHaveBeenCalled();
		expect(fetchText).not.toHaveBeenCalled();
		expect(summarizeText).not.toHaveBeenCalled();
	});

	it('refuses to summarize when there is too little text', async () => {
		findEntry.mockResolvedValue({ ...adEntry } as never);
		fetchAdText.mockResolvedValue('Kort.');

		expect(await summarizeDraftEntry('entry-1')).toBe('no-text');
		expect(summarizeText).not.toHaveBeenCalled();
	});
});

describe('updateDraftEntrySummary', () => {
	it('reports nothing saved for an entry in a sent issue', async () => {
		updateEntries.mockResolvedValue({ count: 0 });

		expect(await updateDraftEntrySummary('sent-entry', 'Ny text')).toBe(false);
		expect(updateEntries.mock.calls[0][0]?.where).toEqual({
			id: 'sent-entry',
			newsletter: { status: 'DRAFT' }
		});
	});
});

describe('markSent', () => {
	const now = new Date('2026-11-17T08:00:00Z');

	it('marks the newsletter sent and creates the next draft', async () => {
		findFirst.mockResolvedValue(null);

		await markSent('draft-1', now);

		expect(update.mock.calls[0][0]).toEqual({
			where: { id: 'draft-1' },
			data: { status: 'SENT', sentAt: now }
		});
		expect(create.mock.calls[0][0].data).toEqual({ subject: 'Nyhetsbrev vecka 48 2026' });
	});

	it('does not create a second draft when one already exists', async () => {
		findFirst.mockResolvedValue(draft());

		await markSent('older-1', now);

		expect(create).not.toHaveBeenCalled();
	});
});
