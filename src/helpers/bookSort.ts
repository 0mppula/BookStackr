export interface bookSortType {
	id: string;
	desc: boolean;
}

// The most recently added books first.
export const defaultSortBy: bookSortType[] = [{ id: 'index', desc: true }];

// The name of each sortable table column in the URL.
const sortParamNames: { [columnId: string]: string } = {
	index: 'added',
	author: 'author',
	title: 'title',
	category: 'category',
	readingMedium: 'medium',
	yearRead: 'year',
	status: 'status',
};

/* Turn URL values such as "title" and "-year" (descending) into columns, skipping invalid ones. */
export const parseSortBy = (values: string[]): bookSortType[] => {
	const sortBy: bookSortType[] = [];

	values.forEach((value) => {
		const desc = value.startsWith('-');
		const name = desc ? value.slice(1) : value;
		const id = Object.keys(sortParamNames).find((key) => sortParamNames[key] === name);

		if (id && !sortBy.some((sort) => sort.id === id)) sortBy.push({ id, desc });
	});

	return sortBy.length ? sortBy : defaultSortBy;
};

/* The URL values of a sort order, or none for the default order. */
export const getSortParams = (sortBy: bookSortType[]) => {
	const values = sortBy.map(({ id, desc }) => `${desc ? '-' : ''}${sortParamNames[id]}`);

	return values.join() === '-added' ? [] : values;
};

/*
 * The sort order after clicking a column: ascending, descending and then the default order.
 * With multi (shift + click) the column is added to the current order instead of replacing it.
 */
export const toggleSortBy = (sortBy: bookSortType[], id: string, multi = false): bookSortType[] => {
	const current = multi || sortBy.length === 1 ? sortBy.find((sort) => sort.id === id) : undefined;

	if (!current) return [...(multi ? sortBy : []), { id, desc: false }];

	// Newest first is the default order, so removing it would change nothing.
	if (current.desc && id === 'index' && sortBy.length === 1) return [{ id, desc: false }];

	const newSortBy = current.desc
		? sortBy.filter((sort) => sort !== current)
		: sortBy.map((sort) => (sort === current ? { id, desc: true } : sort));

	return newSortBy.length ? newSortBy : defaultSortBy;
};
