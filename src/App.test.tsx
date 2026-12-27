import { configureStore } from '@reduxjs/toolkit';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter, NavigateFunction, useLocation, useNavigate } from 'react-router-dom';

import App from './App';
import authReducer from './features/auth/slice';
import booksReducer from './features/books/slice';

jest.mock('./config/firebase');
jest.mock('./assets/data/books');
// Chart.js needs a real canvas, which jsdom does not have.
jest.mock('./components/Stats/StatsCharts', () => () => null);

let url: string;
let navigate: NavigateFunction;

// Exposes the current URL and navigation of the router to the tests.
const RouterSpy = () => {
	const { pathname, search } = useLocation();
	url = pathname + search;
	navigate = useNavigate();
	return null;
};

const renderApp = async (path = '/books') => {
	const store = configureStore({ reducer: { books: booksReducer, auth: authReducer } });

	render(
		<Provider store={store}>
			<MemoryRouter initialEntries={[path]}>
				<App />
				<RouterSpy />
			</MemoryRouter>
		</Provider>
	);
	await waitFor(() => expect(store.getState().books.loading).toBe(false));
};

const row = (title: string) => screen.queryByRole('row', { name: new RegExp(title) });

// Both modals are always in the DOM, so look inside the one with the given heading.
const getForm = (heading: string) =>
	// eslint-disable-next-line testing-library/no-node-access
	screen.getByRole('heading', { name: heading }).closest('form') as HTMLElement;

const titleInput = (form: HTMLElement) => within(form).getByPlaceholderText('Enter books title name...');
const authorInput = (form: HTMLElement) => within(form).getByPlaceholderText('Enter author name...');

const selects = ['category', 'medium', 'status'];
const select = (form: HTMLElement, name: string, option: string) => {
	fireEvent.keyDown(within(form).getAllByRole('combobox')[selects.indexOf(name)], { key: 'ArrowDown' });
	userEvent.click(within(form).getByText(option));
};

const openAddForm = () => {
	userEvent.click(screen.getByRole('button', { name: 'Add a new book' }));
	return getForm('Add New Book');
};

const openEditForm = (title: string) => {
	userEvent.click(within(row(title) as HTMLElement).getByRole('button'));
	return getForm('Edit Book');
};

let fetchMock: jest.Mock;

beforeEach(() => {
	fetchMock = jest.fn().mockResolvedValue({
		ok: true,
		json: async () => ({ author: 'Carl Sagan', shelves: [{ name: 'science', count: 10 }] }),
	});
	global.fetch = fetchMock;
	window.scrollTo = jest.fn();
});

describe('books page', () => {
	test('lists the newest books first, until another order is chosen', async () => {
		await renderApp();
		const order = () =>
			screen
				.getAllByRole('row')
				.slice(1)
				.map((row) => within(row).getAllByRole('cell')[2].textContent);

		expect(order()).toEqual(['Atomic Habits', 'Meditations', 'Dune']);

		userEvent.click(screen.getByRole('columnheader', { name: 'Title' }));
		expect(order()).toEqual(['Atomic Habits', 'Dune', 'Meditations']);
	});

	test('searches, filters by status and clears the filters', async () => {
		await renderApp();
		expect(row('Dune')).toBeInTheDocument();
		expect(row('Atomic Habits')).toBeInTheDocument();

		userEvent.type(screen.getByRole('searchbox'), 'herbert');
		await waitFor(() => expect(row('Atomic Habits')).not.toBeInTheDocument());
		expect(row('Dune')).toBeInTheDocument();

		userEvent.click(screen.getByRole('checkbox', { name: 'Read' }));
		expect(screen.getByText(/No books found/)).toBeInTheDocument();

		userEvent.click(screen.getByRole('button', { name: 'Clear all filters' }));
		expect(row('Dune')).toBeInTheDocument();
		expect(row('Atomic Habits')).toBeInTheDocument();
	});
});

describe('filters in the URL', () => {
	test('applies the filters of an opened link', async () => {
		await renderApp('/books?q=frank&status=read&year=2022&category=novel');

		expect(row('Dune')).toBeInTheDocument();
		expect(row('Meditations')).not.toBeInTheDocument();
		expect(screen.getByRole('searchbox')).toHaveValue('frank');
		expect(screen.getByRole('checkbox', { name: 'Read' })).toBeChecked();
		expect(screen.getByRole('checkbox', { name: 'Reading' })).not.toBeChecked();
		expect(screen.queryByText('All years')).not.toBeInTheDocument();
		expect(screen.queryByText('All categories')).not.toBeInTheDocument();
	});

	test('writes every filter to the URL and removes them when cleared', async () => {
		await renderApp('/books?ref=mail');
		const choose = (current: string, option: string) => {
			// eslint-disable-next-line testing-library/no-node-access
			const container = screen.getByText(current).closest('.react-select-container');
			const input = within(container as HTMLElement).getByRole('combobox');
			fireEvent.keyDown(input, { key: 'ArrowDown' });
			userEvent.click(within(container as HTMLElement).getByText(option));
		};

		choose('All years', '2022');
		choose('All categories', 'science fiction');
		userEvent.type(screen.getByRole('searchbox'), 'dune');
		// Right after typing, so that the delayed search must not undo it.
		userEvent.click(screen.getByRole('checkbox', { name: 'Reading' }));

		const filters = 'q=dune&status=read&status=want+to+read&year=2022&category=science+fiction';
		await waitFor(() => expect(url).toBe(`/books?ref=mail&${filters}`));
		expect(row('Dune')).toBeInTheDocument();

		userEvent.click(screen.getByRole('button', { name: 'Clear all filters' }));
		expect(url).toBe('/books?ref=mail');
		expect(screen.getByRole('searchbox')).toHaveValue('');
		expect(row('Atomic Habits')).toBeInTheDocument();
	});

	test('keeps the filters when returning from the stats page', async () => {
		await renderApp('/books?q=dune&status=read');

		userEvent.click(screen.getByRole('link', { name: 'Stats' }));
		expect(url).toBe('/stats');

		userEvent.click(screen.getByRole('link', { name: 'Books' }));
		expect(url).toBe('/books?q=dune&status=read');
		expect(screen.getByRole('searchbox')).toHaveValue('dune');
		expect(row('Meditations')).not.toBeInTheDocument();
	});

	test('keeps the sort order through the stats page and when clearing the filters', async () => {
		const titles = () =>
			screen
				.getAllByRole('row')
				.slice(1)
				.map((row) => within(row).getAllByRole('cell')[2].textContent);
		const header = (name: RegExp) => screen.getByRole('columnheader', { name });

		await renderApp('/books?year=2023&sort=title');
		expect(titles()).toEqual(['Atomic Habits', 'Meditations']);

		userEvent.click(header(/^Title/));
		expect(url).toBe('/books?year=2023&sort=-title');
		expect(titles()).toEqual(['Meditations', 'Atomic Habits']);

		userEvent.click(screen.getByRole('link', { name: 'Stats' }));
		userEvent.click(screen.getByRole('link', { name: 'Books' }));
		userEvent.click(screen.getByRole('button', { name: 'Clear all filters' }));
		expect(url).toBe('/books?sort=-title');
		expect(titles()).toEqual(['Meditations', 'Dune', 'Atomic Habits']);

		userEvent.click(header(/^Year/));
		userEvent.click(header(/^Title/), { shiftKey: true });
		expect(url).toBe('/books?sort=year&sort=title');
		expect(titles()).toEqual(['Dune', 'Atomic Habits', 'Meditations']);

		userEvent.click(header(/^Edit/));
		expect(url).toBe('/books?sort=year&sort=title');
	});

	test('follows the back button', async () => {
		await renderApp('/books?q=dune');
		act(() => navigate('/books?q=meditations'));
		expect(screen.getByRole('searchbox')).toHaveValue('meditations');

		act(() => navigate(-1));
		expect(screen.getByRole('searchbox')).toHaveValue('dune');
		expect(row('Dune')).toBeInTheDocument();
		expect(row('Meditations')).not.toBeInTheDocument();
	});

	test('keeps a space at the end of the search while typing', async () => {
		await renderApp();
		userEvent.type(screen.getByRole('searchbox'), 'atomic ');

		await waitFor(() => expect(url).toBe('/books?q=atomic'));
		expect(screen.getByRole('searchbox')).toHaveValue('atomic ');
	});
});

describe('adding a book', () => {
	test('fills in the Goodreads suggestions and adds the book', async () => {
		await renderApp();
		const form = openAddForm();

		userEvent.type(titleInput(form), 'Cosmos');
		await waitFor(() => expect(authorInput(form)).toHaveValue('Carl Sagan'));
		expect(within(form).getByText('Science')).toBeInTheDocument();

		select(form, 'medium', 'Paper');
		select(form, 'status', 'Reading');
		userEvent.click(within(form).getByRole('button', { name: 'Add' }));

		expect(await screen.findByText('Book added.')).toBeInTheDocument();
		expect(row('Cosmos')).toHaveTextContent(/Carl Sagan.*science.*paper.*reading/);
		expect(titleInput(form)).toHaveValue('');
	});

	test('requires every field', async () => {
		await renderApp();
		const form = openAddForm();

		userEvent.click(within(form).getByRole('button', { name: 'Add' }));

		// Everything but the year, which defaults to the current one.
		expect(within(form).getAllByText('This field is required!')).toHaveLength(5);
		expect(screen.queryByText('Book added.')).not.toBeInTheDocument();
	});

	test('never overwrites an author or category entered by hand', async () => {
		await renderApp();
		const form = openAddForm();

		userEvent.type(authorInput(form), 'My Author');
		userEvent.type(titleInput(form), 'Cosmos');
		await within(form).findByText('Suggested from Goodreads');
		expect(authorInput(form)).toHaveValue('My Author');

		select(form, 'category', 'History');
		userEvent.type(titleInput(form), ' II');
		// Give the debounced lookup time to run, it should not.
		await new Promise((resolve) => setTimeout(resolve, 400));

		expect(fetchMock).toHaveBeenCalledTimes(1);
		expect(authorInput(form)).toHaveValue('My Author');
		expect(within(form).getByText('Science')).toBeInTheDocument();
		expect(within(form).getByText('History')).toBeInTheDocument();
	});

	test('still works when the Goodreads lookup fails', async () => {
		fetchMock.mockRejectedValue(new Error('offline'));
		await renderApp();
		const form = openAddForm();

		userEvent.type(titleInput(form), 'Cosmos');
		await within(form).findByText('Goodreads lookup failed, select manually.');
		userEvent.type(authorInput(form), 'Carl Sagan');
		select(form, 'category', 'Space');
		select(form, 'medium', 'Audio');
		select(form, 'status', 'Read');
		userEvent.click(within(form).getByRole('button', { name: 'Add' }));

		await waitFor(() => expect(row('Cosmos')).toHaveTextContent(/Carl Sagan.*space.*audio/));
	});
});

describe('editing a book', () => {
	test('saves the changes without a Goodreads lookup', async () => {
		await renderApp();
		const form = openEditForm('Dune');
		expect(authorInput(form)).toHaveValue('Frank Herbert');

		userEvent.clear(titleInput(form));
		userEvent.type(titleInput(form), 'Dune Messiah');
		userEvent.click(within(form).getByRole('button', { name: 'Save' }));

		await waitFor(() => expect(row('Dune Messiah')).toBeInTheDocument());
		expect(row('Dune Messiah')).toHaveTextContent(/Frank Herbert.*paper.*2022.*read/);
		expect(fetchMock).not.toHaveBeenCalled();
	});

	test('deletes the book only after confirmation', async () => {
		const confirm = jest.spyOn(window, 'confirm').mockReturnValue(false);
		await renderApp();
		const form = openEditForm('Dune');

		userEvent.click(within(form).getByRole('button', { name: 'Delete' }));
		expect(row('Dune')).toBeInTheDocument();

		confirm.mockReturnValue(true);
		userEvent.click(within(form).getByRole('button', { name: 'Delete' }));
		await waitFor(() => expect(row('Dune')).not.toBeInTheDocument());
		expect(row('Meditations')).toBeInTheDocument();
	});
});

test('shows the reading stats after navigating to the stats page', async () => {
	await renderApp();
	userEvent.click(screen.getByRole('link', { name: 'Stats' }));

	expect(row('^2022 1 0 0 1')).toBeInTheDocument();
	expect(row('^2023 1 1 0 0')).toBeInTheDocument();
	expect(screen.getByRole('heading', { name: 'Meditations' })).toBeInTheDocument();
	expect(screen.queryByRole('heading', { name: 'Atomic Habits' })).not.toBeInTheDocument();
	expect(document.title).toBe('Stats - BookStackr');
});

test('redirects unknown pages to the books page', async () => {
	await renderApp('/nope');
	expect(row('Dune')).toBeInTheDocument();
});
