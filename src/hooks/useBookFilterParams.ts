import { useCallback, useLayoutEffect } from 'react';
import { useDispatch } from 'react-redux';
import { useSearchParams } from 'react-router-dom';

import { setFilters } from '../features/books/slice';
import {
	bookFiltersType,
	parseBookFilters,
	writeBookFilters,
} from '../helpers/bookFilterParams';

export type updateBookFiltersType = (changes: Partial<bookFiltersType>) => void;

/*
 * Keeps the book filters and sort order in the URL. The URL is the source of truth: the returned function only
 * changes the URL, and every URL change, also from a link or the back button, updates the store.
 */
const useBookFilterParams = (): updateBookFiltersType => {
	const [searchParams, setSearchParams] = useSearchParams();
	const dispatch = useDispatch();

	useLayoutEffect(() => {
		dispatch(setFilters(parseBookFilters(searchParams)));
	}, [searchParams, dispatch]);

	return useCallback(
		(changes: Partial<bookFiltersType>) => {
			const filters = { ...parseBookFilters(searchParams), ...changes };

			// Replace the history entry, so that the back button still leaves the page.
			setSearchParams(writeBookFilters(filters, searchParams), { replace: true });
		},
		[searchParams, setSearchParams]
	);
};

export default useBookFilterParams;
