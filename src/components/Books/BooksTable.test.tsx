import { configureStore } from '@reduxjs/toolkit';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';

import { bookType } from '../../assets/data/books';
import authReducer from '../../features/auth/slice';
import booksReducer from '../../features/books/slice';
import BooksTable from './BooksTable';

jest.mock('../../config/firebase');

const makeBook = (index: number): bookType => ({
	id: `book-${index}`,
	index,
	author: 'Some Author',
	title: `Book ${index}`,
	category: ['science'],
	readingMedium: 'paper',
	yearRead: 2023,
	status: 'read',
});

// A page holds 25 books.
test.each([
	[0, 1],
	[25, 1],
	[26, 2],
	[51, 3],
])('shows the page count for %i books as %i', (bookCount, pageCount) => {
	const books = Array.from({ length: bookCount }, (_, i) => makeBook(i + 1));
	const store = configureStore({
		reducer: { books: booksReducer, auth: authReducer },
		preloadedState: { books: { ...booksReducer(undefined, { type: 'init' }), books } },
	});

	render(
		<Provider store={store}>
			<BooksTable updateFilters={jest.fn()} />
		</Provider>
	);

	expect(screen.getByText(/Go to page/)).toHaveTextContent(`Page 1 / ${pageCount} |`);
});
