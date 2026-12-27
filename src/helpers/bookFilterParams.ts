import { bookCategories, bookStatuses } from '../assets/data/bookSelectValues';
import { bookStatusType } from '../assets/data/books';
import { selectItemType } from '../components/FormComponents/FormTypes';
import { bookSortType, defaultSortBy, getSortParams, parseSortBy } from './bookSort';

export interface bookFiltersType {
	query: string;
	statusFilters: bookStatusType[];
	yearReadFilters: selectItemType[];
	categoryFilters: selectItemType[];
	sortBy: bookSortType[];
}

export const defaultBookFilters: bookFiltersType = {
	query: '',
	statusFilters: ['read', 'want to read', 'reading'],
	yearReadFilters: [{ label: 'All years', value: null }],
	categoryFilters: [{ label: 'All categories', value: null }],
	sortBy: defaultSortBy,
};

// Stands for every status being unchecked, as a missing status means that all are checked.
const NO_STATUS = 'none';

const getUniqueValues = (params: URLSearchParams, name: string) =>
	Array.from(new Set(params.getAll(name).map((value) => value.trim()))).filter(Boolean);

/* Read the book filters and sort order from the URL. Missing or invalid values fall back to the defaults. */
export const parseBookFilters = (params: URLSearchParams): bookFiltersType => {
	const statusValues = getUniqueValues(params, 'status');
	const statusFilters = statusValues.filter((value) =>
		bookStatuses.some((status) => status.value === value)
	) as bookStatusType[];
	const showNoStatus = statusFilters.length === 0 && statusValues.includes(NO_STATUS);

	const yearReadFilters = getUniqueValues(params, 'year')
		.map(Number)
		.filter(Number.isFinite)
		.map((year) => ({ label: `${year}`, value: year }));

	const categoryFilters = getUniqueValues(params, 'category').map((value) => ({
		label: value,
		value,
		color: bookCategories.find((category) => category.value === value)?.color,
	}));

	return {
		query: params.get('q')?.trim() ?? defaultBookFilters.query,
		statusFilters:
			statusFilters.length || showNoStatus ? statusFilters : defaultBookFilters.statusFilters,
		yearReadFilters: yearReadFilters.length
			? yearReadFilters
			: defaultBookFilters.yearReadFilters,
		categoryFilters: categoryFilters.length
			? categoryFilters
			: defaultBookFilters.categoryFilters,
		sortBy: parseSortBy(getUniqueValues(params, 'sort')),
	};
};

/*
 * Write the book filters and sort order to a copy of the URL params, leaving out defaults and
 * keeping other params.
 */
export const writeBookFilters = (filters: bookFiltersType, params?: URLSearchParams) => {
	const { query, statusFilters, yearReadFilters, categoryFilters, sortBy } = filters;
	const newParams = new URLSearchParams(params);
	const allStatusesSelected = statusFilters.length === bookStatuses.length;

	const values: { [name: string]: (string | number | null)[] } = {
		q: [query],
		status: allStatusesSelected ? [] : statusFilters.length ? statusFilters : [NO_STATUS],
		year: yearReadFilters.map(({ value }) => value),
		category: categoryFilters.map(({ value }) => value),
		sort: getSortParams(sortBy),
	};

	Object.entries(values).forEach(([name, nameValues]) => {
		newParams.delete(name);
		nameValues.forEach((value) => {
			if (value !== null && value !== '') newParams.append(name, `${value}`);
		});
	});

	return newParams;
};
