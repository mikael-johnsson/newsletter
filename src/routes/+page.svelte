<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { REGIONS } from '#lib/regions.ts';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();
</script>

<header class="flex justify-end p-4 sm:p-8">
	<a
		href={resolve('/login')}
		class="rounded-pill bg-primary px-6 py-2 font-display text-h2 text-ink focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-ink sm:p-4"
	>
		Log in
	</a>
</header>

<main class="mx-auto w-120 px-4 py-16 sm:w-150 md:w-220">
	<h1 class="font-display text-h2 sm:text-display">Nyhetsbrevet Push to Main</h1>
	<p class="mt-8 w-120 text-body sm:w-150">
		Korta technyheter och relevanta jobbannonser. Brevet kommer en gång i veckan - aldrig oftare.
	</p>
	{#if form?.success}
		<p role="status" class="mt-8 font-bold">
			Kolla din inkorg! Vi har skickat en länk som bekräftar din prenumeration.
		</p>
	{:else}
		<form class="mt-8 flex flex-col gap-4" action="?/subscribe" method="POST" use:enhance>
			<label for="email" class="font-display text-h2">Din email</label>
			<input
				id="email"
				name="email"
				type="email"
				autocomplete="email"
				required
				value={form?.email ?? ''}
				aria-invalid={form?.error ? 'true' : undefined}
				aria-describedby={form?.error ? 'email-error' : undefined}
				class="w-120 rounded-sm border-0 bg-ink/5 px-4 py-2 text-body focus:ring-4 focus:ring-ink"
			/>

			{#if form?.error}
				<p id="email-error" role="alert" class="font-bold">{form.error}</p>
			{/if}

			<fieldset class="mt-4 flex flex-col gap-2">
				<legend class="font-display text-h2">Jobb från</legend>
				<p class="text-body">Välj inget för att få jobb från alla städer.</p>
				{#each REGIONS as region (region.id)}
					<label class="flex items-center gap-2 text-body">
						<input
							type="checkbox"
							name="region"
							value={region.id}
							checked={form?.regions?.includes(region.id) ?? false}
							class="size-5 rounded-sm border-2 border-ink bg-paper text-ink focus:ring-4 focus:ring-ink"
						/>
						{region.label}
					</label>
				{/each}
			</fieldset>

			<button
				class="self-start rounded-pill bg-primary px-6 py-2 font-display text-h2 text-ink hover:cursor-pointer focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-ink sm:p-4"
			>
				Prenumerera
			</button>
		</form>
	{/if}
</main>

<footer class="mx-auto w-120 px-4 py-16 sm:w-150 md:w-220">
	<ul class="flex justify-center gap-4">
		<li class="font-display text-h4">
			<a target="_blank" href="https://github.com/mikael-johnsson/newsletter">Github</a>
		</li>
		<li class="font-display text-h4">
			<a target="_blank" href="https://www.linkedin.com/in/mikael-johnsson/">LinkedIn</a>
		</li>
	</ul>
	<p class="mt-6 text-center font-display text-h4">© 2026 Mikael Johnsson</p>
</footer>
