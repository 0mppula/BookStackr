import { matchShelvesToCategories, shelfType } from './matchShelvesToCategories';

const shelves = (counts: Record<string, number>): shelfType[] =>
	Object.entries(counts).map(([name, count]) => ({ name, count }));

const match = (counts: Record<string, number>) =>
	matchShelvesToCategories(shelves(counts)).map(({ value }) => value);

test('picks the three most voted app categories and skips unknown shelves', () => {
	expect(
		match({
			'to-read': 72995,
			politics: 132,
			philosophy: 1462,
			'non-fiction': 790,
			psychology: 258,
			sociology: 212,
			'self-help': 100,
		})
	).toEqual(['philosophy', 'psychology', 'politics']);
});

test('matches hyphenated shelves and synonyms once per category', () => {
	expect(match({ 'sci-fi': 900, 'science-fiction': 800, fiction: 850 })).toEqual([
		'science fiction',
		'fiction',
	]);
});

test('drops categories with a negligible share of the votes', () => {
	expect(match({ programming: 1000, war: 3 })).toEqual(['programming']);
});

test('returns nothing when no shelf matches', () => {
	expect(match({ 'to-read': 10, sociology: 5 })).toEqual([]);
	expect(match({})).toEqual([]);
});
