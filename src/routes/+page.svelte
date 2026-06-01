<script lang="ts">
	type SongResult = {
		artwork: {
			artworkUrl: string | null;
			collectionName: string | null;
			source: string;
			trackViewUrl: string | null;
		} | null;
		chartDate: string;
		firstChartDate: string;
		latestChartDate: string;
		requestedDate: string;
		song: {
			artist: string;
			lastWeek: number | null;
			peakPosition: number;
			title: string;
			weeksOnChart: number;
		};
	};

	const months = [
		{ label: 'January', value: 1 },
		{ label: 'February', value: 2 },
		{ label: 'March', value: 3 },
		{ label: 'April', value: 4 },
		{ label: 'May', value: 5 },
		{ label: 'June', value: 6 },
		{ label: 'July', value: 7 },
		{ label: 'August', value: 8 },
		{ label: 'September', value: 9 },
		{ label: 'October', value: 10 },
		{ label: 'November', value: 11 },
		{ label: 'December', value: 12 }
	];

	const today = new Date();
	const currentYear = today.getFullYear();
	const startYear = 1958;
	const years = Array.from(
		{ length: currentYear - startYear + 1 },
		(_, index) => currentYear - index
	);
	const todayDate = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()))
		.toISOString()
		.slice(0, 10);

	let day = $state(1);
	let month = $state(1);
	let year = $state(1990);
	let result = $state<SongResult | null>(null);
	let error = $state('');
	let loading = $state(false);

	let dayOptions = $derived(
		Array.from({ length: getDaysInMonth(year, month) }, (_, index) => index + 1)
	);
	let selectedDate = $derived(`${year}-${pad(month)}-${pad(day)}`);
	let selectedDateIsFuture = $derived(selectedDate > todayDate);

	$effect(() => {
		if (day <= dayOptions.length) {
			return;
		}

		day = dayOptions.length;
	});

	function pad(value: number) {
		return value.toString().padStart(2, '0');
	}

	function getDaysInMonth(selectedYear: number, selectedMonth: number) {
		return new Date(selectedYear, selectedMonth, 0).getDate();
	}

	function formatDate(value: string) {
		return new Intl.DateTimeFormat('en-US', {
			dateStyle: 'long',
			timeZone: 'UTC'
		}).format(new Date(`${value}T00:00:00.000Z`));
	}

	async function searchBillboard() {
		if (selectedDateIsFuture) {
			result = null;
			error = 'Choose a date that has already happened.';
			return;
		}

		loading = true;
		error = '';
		result = null;

		try {
			const response = await fetch(`/api/billboard?date=${selectedDate}`);
			const payload = (await response.json()) as SongResult | { error?: string };

			if (!response.ok) {
				throw new Error(
					'error' in payload && payload.error ? payload.error : 'No chart was found.'
				);
			}

			result = payload as SongResult;
		} catch (caughtError) {
			error = caughtError instanceof Error ? caughtError.message : 'No chart was found.';
		} finally {
			loading = false;
		}
	}
</script>

<svelte:head>
	<title>Billboard Birthday Song</title>
	<meta
		name="description"
		content="Find the Billboard Hot 100 number-one song for a selected birth date."
	/>
</svelte:head>

<main class="min-h-screen bg-[#f5f0e8] text-[#181713]">
	<section
		class="mx-auto flex min-h-screen w-full max-w-6xl flex-col justify-center gap-8 px-5 py-8 sm:px-8"
	>
		<header class="max-w-3xl">
			<p class="mb-3 text-sm font-semibold tracking-[0.16em] text-[#b3261e] uppercase">
				Billboard Hot 100
			</p>
			<h1 class="max-w-2xl text-4xl leading-none font-black sm:text-6xl">Birthday Song Finder</h1>
		</header>

		<div class="grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
			<form
				class="rounded-lg border border-[#d8d0c2] bg-white p-5 shadow-sm sm:p-6"
				onsubmit={(event) => {
					event.preventDefault();
					void searchBillboard();
				}}
			>
				<div class="grid gap-4 sm:grid-cols-3">
					<label class="grid gap-2 text-sm font-semibold text-[#4c473f]">
						Day
						<select
							bind:value={day}
							class="h-12 rounded-md border-[#c8beb0] bg-[#fffdf8] text-base font-semibold text-[#181713] shadow-none focus:border-[#007c89] focus:ring-[#007c89]"
						>
							{#each dayOptions as item (item)}
								<option value={item}>{item}</option>
							{/each}
						</select>
					</label>

					<label class="grid gap-2 text-sm font-semibold text-[#4c473f]">
						Month
						<select
							bind:value={month}
							class="h-12 rounded-md border-[#c8beb0] bg-[#fffdf8] text-base font-semibold text-[#181713] shadow-none focus:border-[#007c89] focus:ring-[#007c89]"
						>
							{#each months as item (item.value)}
								<option value={item.value}>{item.label}</option>
							{/each}
						</select>
					</label>

					<label class="grid gap-2 text-sm font-semibold text-[#4c473f]">
						Year
						<select
							bind:value={year}
							class="h-12 rounded-md border-[#c8beb0] bg-[#fffdf8] text-base font-semibold text-[#181713] shadow-none focus:border-[#007c89] focus:ring-[#007c89]"
						>
							{#each years as item (item)}
								<option value={item}>{item}</option>
							{/each}
						</select>
					</label>
				</div>

				<div class="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
					<div class="min-h-6 text-sm font-medium text-[#665f54]">
						{#if selectedDateIsFuture}
							Choose a date that has already happened.
						{:else}
							{formatDate(selectedDate)}
						{/if}
					</div>

					<button
						type="submit"
						disabled={loading || selectedDateIsFuture}
						class="h-12 rounded-md bg-[#b3261e] px-5 text-sm font-black text-white transition hover:bg-[#8f1d17] disabled:cursor-not-allowed disabled:bg-[#c9c1b6] sm:min-w-36"
					>
						{loading ? 'Searching...' : 'Find Song'}
					</button>
				</div>
			</form>

			<section
				class="min-h-[22rem] rounded-lg bg-[#151515] p-5 text-white shadow-sm sm:p-6"
				aria-live="polite"
			>
				{#if result}
					<div class="grid h-full gap-6 sm:grid-cols-[15rem_1fr] sm:items-center">
						<div class="aspect-square overflow-hidden rounded-md bg-[#2a2926]">
							{#if result.artwork?.artworkUrl}
								<img
									src={result.artwork.artworkUrl}
									alt={`Artwork matched for ${result.song.title} by ${result.song.artist}`}
									class="h-full w-full object-cover"
								/>
							{:else}
								<div class="grid h-full place-items-center bg-[#2f6f73]">
									<div
										class="grid h-36 w-36 place-items-center rounded-full border-[18px] border-[#101010] bg-[#f5f0e8] text-4xl font-black text-[#b3261e]"
									>
										#1
									</div>
								</div>
							{/if}
						</div>

						<div>
							<p class="mb-3 text-sm font-semibold tracking-[0.14em] text-[#f0b84a] uppercase">
								{formatDate(result.requestedDate)}
							</p>
							<h2 class="text-3xl leading-tight font-black sm:text-5xl">{result.song.title}</h2>
							<p class="mt-3 text-xl font-semibold text-[#f5f0e8]">{result.song.artist}</p>

							<dl class="mt-6 grid gap-3 text-sm sm:grid-cols-3">
								<div class="rounded-md bg-white/10 p-3">
									<dt class="text-[#c9c1b6]">Chart dated</dt>
									<dd class="mt-1 font-bold">{formatDate(result.chartDate)}</dd>
								</div>
								<div class="rounded-md bg-white/10 p-3">
									<dt class="text-[#c9c1b6]">Weeks listed</dt>
									<dd class="mt-1 font-bold">{result.song.weeksOnChart}</dd>
								</div>
								<div class="rounded-md bg-white/10 p-3">
									<dt class="text-[#c9c1b6]">Previous week</dt>
									<dd class="mt-1 font-bold">
										{result.song.lastWeek ? `#${result.song.lastWeek}` : 'New'}
									</dd>
								</div>
							</dl>

							{#if result.artwork?.trackViewUrl}
								<a
									href={result.artwork.trackViewUrl}
									target="_blank"
									rel="external noreferrer"
									class="mt-6 inline-flex h-11 items-center rounded-md bg-[#f0b84a] px-4 text-sm font-black text-[#151515] hover:bg-[#ffd06b]"
								>
									Open track
								</a>
							{/if}

							{#if result.artwork?.source}
								<p class="mt-4 text-xs font-medium text-[#c9c1b6]">
									Artwork match courtesy of {result.artwork.source}.
								</p>
							{/if}
						</div>
					</div>
				{:else if error}
					<div class="flex h-full min-h-[18rem] items-center">
						<div>
							<p class="text-sm font-semibold tracking-[0.14em] text-[#f0b84a] uppercase">
								No result
							</p>
							<p class="mt-3 max-w-md text-2xl font-black">{error}</p>
						</div>
					</div>
				{:else}
					<div class="flex h-full min-h-[18rem] items-center">
						<div>
							<p class="text-sm font-semibold tracking-[0.14em] text-[#f0b84a] uppercase">Ready</p>
							<p class="mt-3 max-w-md text-3xl leading-tight font-black">
								Pick a date and get the song that ruled that chart week.
							</p>
						</div>
					</div>
				{/if}
			</section>
		</div>
	</section>
</main>
