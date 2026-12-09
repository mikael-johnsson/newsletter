import { fetchArticleText, findArticle } from './articles.ts';
import { db } from './db.ts';
import { articleEntry, jobAdEntry, linkedInAdEntry } from './entries.ts';
import type { LinkedInAd } from './linkedin.ts';
import type { OwnPost } from './own-post.ts';
import { getJobAd, getJobAdText } from './platsbanken.ts';
import { summarize } from './summarize.ts';

const DAY_MS = 24 * 60 * 60 * 1000;

export function isoWeek(date: Date): { week: number; year: number } {
	const thursday = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
	thursday.setUTCDate(thursday.getUTCDate() + 4 - (thursday.getUTCDay() || 7));
	const yearStart = Date.UTC(thursday.getUTCFullYear(), 0, 1);
	const week = Math.ceil(((thursday.getTime() - yearStart) / DAY_MS + 1) / 7);
	return { week, year: thursday.getUTCFullYear() };
}

// A draft goes out the week after it is created, so it is named after that week.
export function draftSubject(now: Date): string {
	const { week, year } = isoWeek(new Date(now.getTime() + 7 * DAY_MS));
	return `Nyhetsbrev vecka ${week} ${year}`;
}

export const withEntries = {
	entries: { orderBy: { position: 'asc' }, include: { jobAd: true } }
} as const;

export async function getCurrentDraft(now = new Date()) {
	const draft = await db.newsletter.findFirst({
		where: { status: 'DRAFT' },
		orderBy: { createdAt: 'asc' },
		include: withEntries
	});
	return (
		draft ?? db.newsletter.create({ data: { subject: draftSubject(now) }, include: withEntries })
	);
}

export type Draft = Awaited<ReturnType<typeof getCurrentDraft>>;

function nextPosition(draft: Draft): number {
	return (draft.entries.at(-1)?.position ?? -1) + 1;
}

export type AddResult = 'added' | 'duplicate' | 'not-found';

export async function addJobAdToDraft(platsbankenId: string): Promise<AddResult> {
	const draft = await getCurrentDraft();
	if (draft.entries.some((entry) => entry.jobAd?.platsbankenId === platsbankenId)) {
		return 'duplicate';
	}

	const job = await getJobAd(platsbankenId);
	if (!job) return 'not-found';

	await db.newsletter.update({
		where: { id: draft.id },
		data: { entries: { create: jobAdEntry(job, nextPosition(draft)) } }
	});
	return 'added';
}

export async function addArticleToDraft(link: string): Promise<AddResult> {
	const draft = await getCurrentDraft();
	if (draft.entries.some((entry) => entry.type === 'ARTICLE' && entry.link === link)) {
		return 'duplicate';
	}

	const article = await findArticle(link);
	if (!article) return 'not-found';

	await db.newsletter.update({
		where: { id: draft.id },
		data: { entries: { create: articleEntry(article, nextPosition(draft)) } }
	});
	return 'added';
}

export async function addLinkedInAdToDraft(ad: LinkedInAd): Promise<'added' | 'duplicate'> {
	const draft = await getCurrentDraft();
	if (draft.entries.some((entry) => entry.type === 'AD' && entry.link === ad.url)) {
		return 'duplicate';
	}

	await db.newsletter.update({
		where: { id: draft.id },
		data: { entries: { create: linkedInAdEntry(ad, nextPosition(draft)) } }
	});
	return 'added';
}

export async function addOwnPostToDraft(post: OwnPost): Promise<void> {
	const draft = await getCurrentDraft();
	await db.newsletter.update({
		where: { id: draft.id },
		data: {
			entries: {
				create: {
					type: 'FREEHAND',
					position: nextPosition(draft),
					title: post.title,
					link: post.url,
					summary: post.text,
					source: 'Från redaktören'
				}
			}
		}
	});
}

export async function removeEntryFromDraft(entryId: string): Promise<boolean> {
	const { count } = await db.entry.deleteMany({
		where: { id: entryId, newsletter: { status: 'DRAFT' } }
	});
	return count > 0;
}

// Below this there is too little to summarize without making things up.
const MIN_SOURCE_TEXT = 200;

export type SummarizeResult = 'summarized' | 'not-found' | 'no-text';

export async function summarizeDraftEntry(entryId: string): Promise<SummarizeResult> {
	const entry = await db.entry.findFirst({
		where: { id: entryId, type: { in: ['AD', 'ARTICLE'] }, newsletter: { status: 'DRAFT' } },
		include: { jobAd: true }
	});
	if (!entry) return 'not-found';

	// LinkedIn ads have no Platsbanken id and we never fetch LinkedIn pages, so they have no text.
	const body = entry.jobAd
		? entry.jobAd.platsbankenId && (await getJobAdText(entry.jobAd.platsbankenId))
		: (entry.link && (await fetchArticleText(entry.link))) || entry.summary;
	if (!body || body.length < MIN_SOURCE_TEXT) return 'no-text';

	const header = entry.jobAd ? `${entry.title}\n${entry.jobAd.employer}` : entry.title;
	const summary = await summarize(`${header}\n\n${body}`);
	// The call takes seconds; the issue may have been scheduled meanwhile.
	return (await updateDraftEntrySummary(entryId, summary)) ? 'summarized' : 'not-found';
}

export async function updateDraftEntrySummary(entryId: string, summary: string): Promise<boolean> {
	const { count } = await db.entry.updateMany({
		where: { id: entryId, newsletter: { status: 'DRAFT' } },
		data: { summary }
	});
	return count > 0;
}

export async function markSent(id: string, now = new Date()): Promise<void> {
	await db.$transaction(async (tx) => {
		await tx.newsletter.update({ where: { id }, data: { status: 'SENT', sentAt: now } });
		const nextDraft = await tx.newsletter.findFirst({ where: { status: 'DRAFT' } });
		if (!nextDraft) {
			await tx.newsletter.create({ data: { subject: draftSubject(now) } });
		}
	});
}

const RECENT_ISSUES = 3;

// Maps each link in the latest issues that have left draft to the newest issue it was in.
export async function getRecentlyUsed(): Promise<Record<string, string>> {
	const issues = await db.newsletter.findMany({
		where: { status: { not: 'DRAFT' } },
		select: { subject: true, entries: { select: { link: true } } },
		orderBy: { createdAt: 'desc' },
		take: RECENT_ISSUES
	});
	const used: Record<string, string> = {};
	for (const { subject, entries } of issues) {
		for (const { link } of entries) if (link) used[link] ??= subject;
	}
	return used;
}

export const ISSUES_PER_PAGE = 12;

export async function countSentIssues(): Promise<number> {
	return db.newsletter.count({ where: { status: 'SENT' } });
}

export async function listSentIssues(page: number) {
	return db.newsletter.findMany({
		where: { status: 'SENT' },
		select: {
			id: true,
			subject: true,
			sentAt: true,
			entries: {
				select: { id: true, title: true, link: true, source: true },
				orderBy: { position: 'asc' }
			}
		},
		orderBy: [{ sentAt: 'desc' }, { id: 'desc' }],
		skip: (page - 1) * ISSUES_PER_PAGE,
		take: ISSUES_PER_PAGE
	});
}
