import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

const BILLBOARD_BASE_URL = 'https://raw.githubusercontent.com/mhollingshead/billboard-hot-100/main';
const VALID_DATE_CACHE_MS = 1000 * 60 * 60;

type ChartSong = {
	song: string;
	artist: string;
	this_week: number;
	last_week: number | null;
	peak_position: number;
	weeks_on_chart: number;
};

type ChartResponse = {
	date: string;
	data: ChartSong[];
};

type ITunesSong = {
	artistName?: string;
	artworkUrl100?: string;
	collectionName?: string;
	previewUrl?: string;
	trackName?: string;
	trackViewUrl?: string;
};

type Fetcher = typeof fetch;

let validDateCache: { dates: string[]; fetchedAt: number } | null = null;

const isIsoDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value);

function normalizeDateParam(value: string | null) {
	if (!value || !isIsoDate(value)) {
		return null;
	}

	const date = new Date(`${value}T00:00:00.000Z`);
	const normalized = date.toISOString().slice(0, 10);

	return normalized === value ? normalized : null;
}

function todayIso() {
	const now = new Date();

	return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
		.toISOString()
		.slice(0, 10);
}

async function getValidDates(fetcher: Fetcher) {
	if (validDateCache && Date.now() - validDateCache.fetchedAt < VALID_DATE_CACHE_MS) {
		return validDateCache.dates;
	}

	const response = await fetcher(`${BILLBOARD_BASE_URL}/valid_dates.json`);

	if (!response.ok) {
		throw new Error(`Could not load Billboard chart dates: ${response.status}`);
	}

	const dates = (await response.json()) as unknown;

	if (!Array.isArray(dates)) {
		throw new Error('Billboard chart dates response was not an array');
	}

	const normalizedDates = dates.filter((date): date is string => {
		return typeof date === 'string' && isIsoDate(date);
	});

	if (normalizedDates.length === 0) {
		throw new Error('Billboard chart dates response was empty');
	}

	normalizedDates.sort();
	validDateCache = { dates: normalizedDates, fetchedAt: Date.now() };

	return normalizedDates;
}

function findChartDate(dates: string[], selectedDate: string) {
	let low = 0;
	let high = dates.length - 1;
	let match: string | null = null;

	while (low <= high) {
		const middle = Math.floor((low + high) / 2);
		const chartDate = dates[middle];

		if (chartDate <= selectedDate) {
			match = chartDate;
			low = middle + 1;
		} else {
			high = middle - 1;
		}
	}

	return match;
}

function simplify(value: string) {
	return value
		.toLowerCase()
		.replace(/&/g, ' and ')
		.replace(/[^a-z0-9]+/g, ' ')
		.trim();
}

function primaryArtist(value: string) {
	return simplify(value).split(/\s+(featuring|feat|with|and)\s+/)[0] ?? simplify(value);
}

function enlargeArtwork(url: string) {
	return url.replace(/100x100bb\./, '600x600bb.');
}

function candidateScore(candidate: ITunesSong, song: ChartSong) {
	const expectedTitle = simplify(song.song);
	const expectedArtist = primaryArtist(song.artist);
	const candidateTitle = simplify(candidate.trackName ?? '');
	const candidateArtist = simplify(candidate.artistName ?? '');
	let score = 0;

	if (candidateTitle === expectedTitle) {
		score += 8;
	} else if (candidateTitle.includes(expectedTitle) || expectedTitle.includes(candidateTitle)) {
		score += 4;
	}

	if (candidateArtist.includes(expectedArtist) || expectedArtist.includes(candidateArtist)) {
		score += 5;
	}

	if (candidate.artworkUrl100) {
		score += 1;
	}

	return score;
}

async function findArtwork(fetcher: Fetcher, song: ChartSong) {
	const searchParams = new URLSearchParams({
		country: 'US',
		entity: 'song',
		limit: '10',
		media: 'music',
		term: `${song.song} ${song.artist}`
	});

	try {
		const response = await fetcher(`https://itunes.apple.com/search?${searchParams.toString()}`);

		if (!response.ok) {
			return null;
		}

		const payload = (await response.json()) as { results?: ITunesSong[] };
		const candidates = Array.isArray(payload.results) ? payload.results : [];
		const bestMatch = candidates
			.filter((candidate) => candidate.trackName && candidate.artistName)
			.sort((left, right) => candidateScore(right, song) - candidateScore(left, song))[0];

		if (!bestMatch) {
			return null;
		}

		return {
			artworkUrl: bestMatch.artworkUrl100 ? enlargeArtwork(bestMatch.artworkUrl100) : null,
			collectionName: bestMatch.collectionName ?? null,
			previewUrl: bestMatch.previewUrl ?? null,
			source: 'iTunes',
			trackViewUrl: bestMatch.trackViewUrl ?? null
		};
	} catch {
		return null;
	}
}

export const GET: RequestHandler = async ({ fetch, url }) => {
	const selectedDate = normalizeDateParam(url.searchParams.get('date'));

	if (!selectedDate) {
		return json({ error: 'Choose a valid date.' }, { status: 400 });
	}

	if (selectedDate > todayIso()) {
		return json({ error: 'Choose a date that has already happened.' }, { status: 400 });
	}

	try {
		const validDates = await getValidDates(fetch);
		const firstChartDate = validDates[0];
		const latestChartDate = validDates[validDates.length - 1];
		const chartDate = findChartDate(validDates, selectedDate);

		if (!chartDate) {
			return json(
				{
					error: `The Billboard Hot 100 archive starts on ${firstChartDate}.`,
					firstChartDate,
					latestChartDate
				},
				{ status: 404 }
			);
		}

		const chartResponse = await fetch(`${BILLBOARD_BASE_URL}/date/${chartDate}.json`);

		if (!chartResponse.ok) {
			throw new Error(`Could not load Billboard chart: ${chartResponse.status}`);
		}

		const chart = (await chartResponse.json()) as ChartResponse;
		const topSong = chart.data.find((song) => song.this_week === 1) ?? chart.data[0];

		if (!topSong) {
			throw new Error('Billboard chart did not include a top song');
		}

		return json({
			artwork: await findArtwork(fetch, topSong),
			chartDate: chart.date || chartDate,
			firstChartDate,
			latestChartDate,
			requestedDate: selectedDate,
			song: {
				artist: topSong.artist,
				lastWeek: topSong.last_week,
				peakPosition: topSong.peak_position,
				title: topSong.song,
				weeksOnChart: topSong.weeks_on_chart
			}
		});
	} catch (error) {
		console.error(error);

		return json(
			{ error: 'Could not reach the chart archive right now. Try again in a moment.' },
			{ status: 502 }
		);
	}
};
