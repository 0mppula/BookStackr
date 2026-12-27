import { configureStore } from '@reduxjs/toolkit';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';

import App from './App';
import authReducer from './features/auth/slice';
import booksReducer from './features/books/slice';

jest.mock('./config/firebase');
jest.mock('./assets/data/books');
// Chart.js needs a real canvas, which jsdom does not have.
jest.mock('./components/Stats/StatsCharts', () => () => null);

const renderApp = async (path = '/books') => {
	const store = configureStore({ reducer: { books: booksReducer, auth: authReducer } });

	render(
		<Provider store={store}>
			<MemoryRouter initialEntries={[path]}>
				<App />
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
