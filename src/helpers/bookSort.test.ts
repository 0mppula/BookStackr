import { bookSortType, defaultSortBy, getSortParams, parseSortBy, toggleSortBy } from './bookSort';

const asc = (id: string): bookSortType => ({ id, desc: false });
const desc = (id: string): bookSortType => ({ id, desc: true });

test('reads and writes the sort order, leaving out the default', () => {
	expect(parseSortBy(['-year', 'title'])).toEqual([desc('yearRead'), asc('title')]);
	expect(getSortParams([desc('yearRead'), asc('title')])).toEqual(['-year', 'title']);
	expect(parseSortBy([])).toEqual(defaultSortBy);
	expect(getSortParams(defaultSortBy)).toEqual([]);
	expect(getSortParams([asc('index')])).toEqual(['added']);
});

test('ignores unknown and repeated columns', () => {
	expect(parseSortBy(['price', '-', 'id', 'constructor'])).toEqual(defaultSortBy);
	expect(parseSortBy(['title', '-title'])).toEqual([asc('title')]);
});

test('cycles through ascending, descending and the default order', () => {
	expect(toggleSortBy(defaultSortBy, 'title')).toEqual([asc('title')]);
	expect(toggleSortBy([asc('title')], 'title')).toEqual([desc('title')]);
	expect(toggleSortBy([desc('title')], 'title')).toEqual(defaultSortBy);
});

test('switches the default column between newest and oldest first', () => {
	expect(toggleSortBy(defaultSortBy, 'index')).toEqual([asc('index')]);
	expect(toggleSortBy([asc('index')], 'index')).toEqual(defaultSortBy);
});

test('adds, toggles and removes columns with multi, and replaces them without', () => {
	const both = [asc('status'), asc('title')];

	expect(toggleSortBy([asc('status')], 'title', true)).toEqual(both);
	expect(toggleSortBy(both, 'status', true)).toEqual([desc('status'), asc('title')]);
	expect(toggleSortBy([desc('status'), asc('title')], 'status', true)).toEqual([asc('title')]);
	expect(toggleSortBy(both, 'title')).toEqual([asc('title')]);
});
