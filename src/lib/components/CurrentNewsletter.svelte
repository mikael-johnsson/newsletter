<script lang="ts">
	import { enhance } from '$app/forms';
	import type { Draft } from '#lib/server/newsletters.ts';

	let {
		newsletter,
		summaryError = null
	}: {
		newsletter: Draft;
		summaryError?: { entryId: string | null; message: string } | null;
	} = $props();

	let removingId = $state<string | null>(null);
	let summarizingId = $state<string | null>(null);
	let savingId = $state<string | null>(null);

	const buttonClass =
		'w-fit rounded-pill bg-ink px-6 py-2 font-bold text-paper hover:cursor-pointer focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-ink disabled:opacity-50';
</script>

<section aria-labelledby="newsletter-subject" class="rounded-md bg-ink/5 p-4 sm:p-8">
	<p class="text-muted">Utkast</p>
	<h2 id="newsletter-subject" class="font-display text-h2">{newsletter.subject}</h2>

	{#if newsletter.entries.length === 0}
		<p class="mt-8">Inga inlägg än. Lägg till annonser med +.</p>
	{:else}
		<ol class="mt-8 flex flex-col gap-8">
			{#each newsletter.entries as entry (entry.id)}
				<li class="flex items-start justify-between gap-4">
					<div class="flex flex-col gap-2">
						<h3 class="font-bold">
							{#if entry.link}
								<a
									href={entry.link}
									rel="external noopener"
									target="_blank"
									class="underline-offset-4 hover:underline focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-ink"
								>
									{entry.title}
								</a>
							{:else}
								{entry.title}
							{/if}
						</h3>
						<p class="whitespace-pre-line">{entry.summary}</p>
						<p class="text-muted">{entry.source}</p>

						{#if entry.type !== 'FREEHAND'}
							<form
								method="POST"
								action="?/summarize"
								use:enhance={() => {
									summarizingId = entry.id;
									return async ({ update }) => {
										await update();
										summarizingId = null;
									};
								}}
							>
								<input type="hidden" name="entryId" value={entry.id} />
								<button disabled={summarizingId === entry.id} class={buttonClass}>
									{summarizingId === entry.id ? 'Sammanfattar…' : 'Sammanfatta med AI'}
								</button>
							</form>
						{/if}

						<details>
							<summary
								class="w-fit cursor-pointer underline-offset-4 hover:underline focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-ink"
							>
								Redigera sammanfattning
							</summary>
							<form
								method="POST"
								action="?/editSummary"
								use:enhance={() => {
									savingId = entry.id;
									return async ({ update }) => {
										await update({ reset: false });
										savingId = null;
									};
								}}
								class="mt-4 flex flex-col gap-4"
							>
								<input type="hidden" name="entryId" value={entry.id} />
								<label for="summary-{entry.id}" class="sr-only"
									>Sammanfattning av {entry.title}</label
								>
								<textarea
									id="summary-{entry.id}"
									name="summary"
									rows="4"
									required
									value={entry.summary}
									class="rounded-sm border-0 bg-ink/5 px-4 py-2 text-body focus:ring-4 focus:ring-ink"
								></textarea>
								<button disabled={savingId === entry.id} class={buttonClass}>
									{savingId === entry.id ? 'Sparar…' : 'Spara'}
								</button>
							</form>
						</details>

						{#if summaryError?.entryId === entry.id}
							<p role="alert" class="font-bold">{summaryError.message}</p>
						{/if}
					</div>

					<form
						method="POST"
						action="?/removeEntry"
						use:enhance={() => {
							removingId = entry.id;
							return async ({ update }) => {
								await update();
								removingId = null;
							};
						}}
					>
						<input type="hidden" name="entryId" value={entry.id} />
						<button
							disabled={removingId === entry.id}
							aria-label="Ta bort {entry.title} från nyhetsbrevet"
							class="shrink-0 rounded-pill bg-accent px-4 py-2 font-display text-h2 text-ink hover:cursor-pointer focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-ink disabled:opacity-50"
						>
							−
						</button>
					</form>
				</li>
			{/each}
		</ol>
	{/if}
</section>
