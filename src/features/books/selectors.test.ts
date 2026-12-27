import { RootState } from '../../app/store';
import { bookType } from '../../assets/data/books';
import {
	selectBooksTableSelectFilterOptions,
	selectMaxBookIndex,
	selectQueryFilteredBooks,
	selectReadBooksByYearByCategory,
	selectReadBooksCategoriesChartData,
	selectReadBooksChartTableData,
	selectReadBooksDataByMedium,
	selectRecentlyReadBooks,
} from './selectors';
import booksReducer from './slice';

jest.mock('../../config/firebase');

const makeBook = (index: number, book: Partial<bookType> = {}): bookType => ({
	id: `book-${index}`,
	index,
	author: 'Some Author',
	title: `Book ${index}`,
	category: ['science'],
	readingMedium: 'paper',
	yearRead: 2023,
	lastReadAt: null,
	status: 'read',
	...book,
});

const makeState = (books: bookType[], filters: Partial<RootState['books']> = {}): RootState => ({
	auth: { user: null, loading: false },
	books: { ...booksReducer(undefined, { type: 'init' }), books, ...filters },
});

const option = (value: string | number) => ({ label: `${value}`, value });

describe('filtering books', () => {
	const books = [
		makeBook(1, { title: 'Dune', author: 'Frank Herbert', category: ['novel'], yearRead: 2022 }),
		makeBook(2, { title: 'Cosmos', author: 'Carl Sagan', category: ['science', 'space'] }),
		makeBook(3, { title: 'Frankenstein', author: 'Mary Shelley', status: 'reading' }),
	];
	const filter = (filters: Partial<RootState['books']>) =>
		selectQueryFilteredBooks(makeState(books, filters)).map(({ title }) => title);

	test('shows every book by default', () => {
		expect(filter({})).toEqual(['Dune', 'Cosmos', 'Frankenstein']);
	});

	test('searches titles and authors, ignoring case', () => {
		expect(filter({ query: 'FRANK' })).toEqual(['Dune', 'Frankenstein']);
		expect(filter({ query: 'nothing' })).toEqual([]);
	});

	test('filters by status, year and category', () => {
		expect(filter({ statusFilters: ['reading'] })).toEqual(['Frankenstein']);
		expect(filter({ statusFilters: [] })).toEqual([]);
		expect(filter({ yearReadFilters: [option(2022)] })).toEqual(['Dune']);
		expect(filter({ categoryFilters: [option('novel'), option('space')] })).toEqual([
			'Dune',
			'Cosmos',
		]);
	});

	test('requires a book to match all filters at once', () => {
		expect(filter({ query: 'frank', yearReadFilters: [option(2023)] })).toEqual([
			'Frankenstein',
		]);
	});
});

describe('filter options', () => {
	const books = [
		makeBook(1, { category: ['space', 'science'], yearRead: 2021 }),
		makeBook(2, { category: ['novel', 'science'], yearRead: 2023 }),
		makeBook(3, { category: ['science'], yearRead: 2021 }),
	];
	const labels = (filters: Partial<RootState['books']> = {}) => {
		const options = selectBooksTableSelectFilterOptions(makeState(books, filters));

		return {
			years: options.yearReadFilterOptions.map(({ label }) => label),
			categories: options.categoryFilterOptions.map(({ label }) => label),
		};
	};

	test('lists each year newest first and each category alphabetically', () => {
		expect(labels()).toEqual({
			years: ['All years', '2023', '2021'],
			categories: ['All categories', 'novel', 'science', 'space'],
		});
	});

	test('drops the "All" option once a filter is selected', () => {
		expect(
			labels({ yearReadFilters: [option(2021)], categoryFilters: [option('novel')] })
		).toEqual({ years: ['2023', '2021'], categories: ['novel', 'science', 'space'] });
	});
});

test('finds the highest index, or 0 without books', () => {
	expect(selectMaxBookIndex(makeState([makeBook(7), makeBook(2)]))).toBe(7);
	expect(selectMaxBookIndex(makeState([]))).toBe(0);
});

describe('stats', () => {
	const books = [
		makeBook(1, { readingMedium: 'audio', category: ['science fiction'], yearRead: 2024 }),
		makeBook(2, { readingMedium: 'audio', yearRead: 2023 }),
		makeBook(3, { readingMedium: 'e-book', yearRead: 2024 }),
		makeBook(4, { readingMedium: 'paper', yearRead: 2024 }),
		makeBook(5, { readingMedium: 'paper', yearRead: 2024, status: 'reading' }),
	];

	afterEach(() => jest.useRealTimers());

	test('counts only read books per medium', () => {
		expect(selectReadBooksDataByMedium(makeState(books))).toEqual({
			totalBooks: 4,
			audioBooks: 2,
			eBooks: 1,
			paperBooks: 1,
			audioBooksPercent: '50.00%',
			eBooksPercent: '25.00%',
			paperBooksPercent: '25.00%',
		});
	});

	test('shows 0% instead of NaN without books', () => {
		expect(selectReadBooksDataByMedium(makeState([]))).toMatchObject({
			totalBooks: 0,
			audioBooksPercent: '0.00%',
		});
	});

	test('summarises each year, using only the elapsed weeks for the current one', () => {
		// Two weeks into 2024.
		jest.useFakeTimers().setSystemTime(new Date(2024, 0, 10, 12));

		const { tableData, chartData } = selectReadBooksChartTableData(makeState(books));

		expect(tableData).toEqual([
			{
				years: 2023,
				totalBooksReadByYear: 1,
				audioBooksReadByYear: 1,
				eBooksReadByYear: 0,
				paperBooksReadByYear: 0,
				audioPercentByYear: '100.00%',
				eBooksPercentByYear: '0.00%',
				paperPercentByYear: '0.00%',
				booksPerWeekByYear: '0.02',
			},
			{
				years: 2024,
				totalBooksReadByYear: 3,
				audioBooksReadByYear: 1,
				eBooksReadByYear: 1,
				paperBooksReadByYear: 1,
				audioPercentByYear: '33.33%',
				eBooksPercentByYear: '33.33%',
				paperPercentByYear: '33.33%',
				booksPerWeekByYear: '1.50',
			},
		]);
		expect(chartData.years).toEqual([2023, 2024]);
		expect(chartData.totalBooksReadByYear).toEqual([1, 3]);
	});

	test('counts categories, most read first', () => {
		expect(selectReadBooksCategoriesChartData(makeState(books))).toEqual({
			categories: ['Science', 'Science Fiction'],
			categoryCounts: [3, 1],
		});
	});

	test('counts categories per year with their color', () => {
		expect(selectReadBooksByYearByCategory(makeState(books))).toEqual({
			years: [2023, 2024],
			datasets: [
				{ label: 'Science', data: [1, 2], backgroundColor: '#3d85c6' },
				{ label: 'Science Fiction', data: [0, 1], backgroundColor: '#ffff00' },
			],
		});
	});
});

describe('recently read books', () => {
	const readOn = (index: number, day: string) => makeBook(index, { lastReadAt: `2023-01-${day}` });
	const recent = (books: bookType[]) =>
		selectRecentlyReadBooks(makeState(books)).map((book) => book && book.index);

	test('returns the four latest, newest first', () => {
		const books = [
			readOn(1, '01'),
			readOn(2, '05'),
			readOn(3, '03'),
			readOn(4, '04'),
			readOn(5, '02'),
		];

		expect(recent(books)).toEqual([2, 4, 3, 5]);
	});

	test('fills missing books with null and skips unread ones', () => {
		const unread = makeBook(2, { status: 'reading', lastReadAt: '2023-02-01' });

		expect(recent([readOn(1, '01'), unread])).toEqual([1, null, null, null]);
	});
});
