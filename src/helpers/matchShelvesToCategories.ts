import { bookCategories } from '../assets/data/bookSelectValues';

export interface shelfType {
	name: string;
	count: number;
}

export type bookCategoryType = typeof bookCategories[number];

export const MAX_SUGGESTED_CATEGORIES = 3;

// Ignore categories with less than 5% of the votes of the top category, they are mostly noise.
const MIN_VOTE_SHARE = 0.05;

// Common Goodreads shelf names that mean the same as one of the app's categories.
const shelfAliases: Record<string, bookCategoryType['value']> = {
	'sci fi': 'science fiction',
	scifi: 'science fiction',
	novels: 'novel',
	biographies: 'biography',
	autobiography: 'biography',
	'self improvement': 'personal development',
	'self development': 'personal development',
	'personal growth': 'personal development',
	'personal finance': 'finance',
	investment: 'investing',
	economy: 'economics',
	political: 'politics',
	tech: 'technology',
	coding: 'programming',
	'software development': 'programming',
	'software engineering': 'programming',
	ai: 'artificial intelligence',
	relationship: 'relationships',
	'true crime': 'crime',
};

/** Picks the app categories with the most Goodreads votes, most voted first. */
export const matchShelvesToCategories = (shelves: shelfType[]): bookCategoryType[] => {
	const votes = new Map<bookCategoryType, number>();

	shelves.forEach(({ name, count }) => {
		const shelf = name.toLowerCase().replace(/[-_\s]+/g, ' ').trim();
		const value = shelfAliases[shelf] ?? shelf;
		const category = bookCategories.find((cat) => cat.value === value);

		// The same people often use several synonyms, so take the highest count over the sum.
		if (category) votes.set(category, Math.max(votes.get(category) ?? 0, count));
	});

	const ranked = Array.from(votes).sort(([, a], [, b]) => b - a);

	return ranked
		.filter(([, count]) => count >= ranked[0][1] * MIN_VOTE_SHARE)
		.slice(0, MAX_SUGGESTED_CATEGORIES)
		.map(([category]) => category);
};
