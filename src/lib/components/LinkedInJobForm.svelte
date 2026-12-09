<script lang="ts">
	import { untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import { REGIONS } from '#lib/regions.ts';
	import type { LinkedInAdErrors, LinkedInAdValues } from '#lib/server/linkedin.ts';

	let { values, errors }: { values?: LinkedInAdValues; errors?: LinkedInAdErrors } = $props();

	const empty: LinkedInAdValues = {
		url: '',
		title: '',
		employer: '',
		region: '',
		deadline: '',
		text: ''
	};
	let fields = $state(untrack(() => ({ ...empty, ...values })));
	let submitting = $state(false);

	const inputClass = 'rounded-sm border-0 bg-ink/5 px-4 py-2 text-body focus:ring-4 focus:ring-ink';
</script>

{#snippet error(name: keyof LinkedInAdErrors)}
	{#if errors?.[name]}<p id="linkedin-{name}-error" class="font-bold">{errors[name]}</p>{/if}
{/snippet}

<form
	method="POST"
	action="?/addLinkedInJob"
	class="flex flex-col gap-4"
	use:enhance={() => {
		submitting = true;
		return async ({ result, update }) => {
			await update({ reset: false });
			if (result.type === 'success') fields = { ...empty };
			submitting = false;
		};
	}}
>
	<label for="linkedin-url">Länk till annonsen</label>
	<input
		id="linkedin-url"
		name="url"
		type="url"
		required
		placeholder="https://www.linkedin.com/jobs/view/…"
		bind:value={fields.url}
		aria-invalid={errors?.url ? 'true' : undefined}
		aria-describedby={errors?.url ? 'linkedin-url-error' : undefined}
		class={inputClass}
	/>
	{@render error('url')}

	<label for="linkedin-title">Tjänst</label>
	<input
		id="linkedin-title"
		name="title"
		required
		maxlength="200"
		bind:value={fields.title}
		aria-invalid={errors?.title ? 'true' : undefined}
		aria-describedby={errors?.title ? 'linkedin-title-error' : undefined}
		class={inputClass}
	/>
	{@render error('title')}

	<label for="linkedin-employer">Arbetsgivare</label>
	<input
		id="linkedin-employer"
		name="employer"
		required
		maxlength="200"
		bind:value={fields.employer}
		aria-invalid={errors?.employer ? 'true' : undefined}
		aria-describedby={errors?.employer ? 'linkedin-employer-error' : undefined}
		class={inputClass}
	/>
	{@render error('employer')}

	<label for="linkedin-region">Ort</label>
	<select
		id="linkedin-region"
		name="region"
		bind:value={fields.region}
		aria-invalid={errors?.region ? 'true' : undefined}
		aria-describedby={errors?.region ? 'linkedin-region-error' : undefined}
		class={inputClass}
	>
		<option value="">Annan ort eller distans (visas för alla)</option>
		{#each REGIONS as { id, label } (id)}
			<option value={id}>{label}</option>
		{/each}
	</select>
	{@render error('region')}

	<label for="linkedin-deadline">Sista ansökningsdag (valfri)</label>
	<input
		id="linkedin-deadline"
		name="deadline"
		type="date"
		bind:value={fields.deadline}
		aria-invalid={errors?.deadline ? 'true' : undefined}
		aria-describedby={errors?.deadline ? 'linkedin-deadline-error' : undefined}
		class={inputClass}
	/>
	{@render error('deadline')}

	<label for="linkedin-text">Sammanfattning (valfri)</label>
	<textarea
		id="linkedin-text"
		name="text"
		maxlength="2000"
		rows="4"
		bind:value={fields.text}
		aria-invalid={errors?.text ? 'true' : undefined}
		aria-describedby={errors?.text ? 'linkedin-text-error' : undefined}
		class={inputClass}></textarea>
	{@render error('text')}

	{#if errors?.form}<p role="alert" class="font-bold">{errors.form}</p>{/if}

	<button
		disabled={submitting}
		class="self-start rounded-pill bg-ink px-6 py-2 font-bold text-paper hover:cursor-pointer focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-ink disabled:opacity-50"
	>
		Lägg till i nyhetsbrev
	</button>
</form>
