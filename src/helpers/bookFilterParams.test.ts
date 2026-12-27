import { defaultSortBy } from './bookSort';
import { defaultBookFilters, parseBookFilters, writeBookFilters } from './bookFilterParams';

const parse = (search: string) => parseBookFilters(new URLSearchParams(search));
const roundTrip = (search: string) => writeBookFilters(parse(search)).toString();

test('uses the defaults without params, and leaves them out of the URL', () => {
	expect(parse('')).toEqual(defaultBookFilters);
	expect(writeBookFilters(defaultBookFilters).toString()).toBe('');
});

test('reads every filter, with the category color', () => {
	expect(parse('q=dune&status=read&year=2022&year=2023&category=self+help')).toEqual({
		query: 'dune',
		statusFilters: ['read'],
		yearReadFilters: [
			{ label: '2022', value: 2022 },
			{ label: '2023', value: 2023 },
		],
		categoryFilters: [{ label: 'self help', value: 'self help', color: '#45818e' }],
		sortBy: defaultSortBy,
	});
});

test.each([
	'q=dune',
	'q=C%2B%2B+%26+100%25',
	'status=read&status=want+to+read',
	'status=none',
	'year=2022&year=2023',
	'category=science+fiction&category=novel',
	'sort=-year&sort=title',
	'q=a&status=reading&year=2022&category=war&sort=-title',
])('writes %s back unchanged', (search) => {
	expect(roundTrip(search)).toBe(search);
});

test('tells no statuses apart from all statuses', () => {
	expect(parse('status=none').statusFilters).toEqual([]);
	expect(roundTrip('status=read&status=reading&status=want+to+read')).toBe('');
});

test('ignores invalid, empty and repeated values', () => {
	expect(parse('q=+&status=lost&year=abc&year=&category=')).toEqual(defaultBookFilters);
	expect(roundTrip('status=read&status=lost&year=2022&year=x&year=2022')).toBe(
		'status=read&year=2022'
	);
});

test('keeps other params and does not change the original', () => {
	const params = new URLSearchParams('ref=mail&q=old');

	expect(writeBookFilters({ ...defaultBookFilters, query: 'new' }, params).toString()).toBe(
		'ref=mail&q=new'
	);
	expect(params.toString()).toBe('ref=mail&q=old');
});
