import { configureStore } from '@reduxjs/toolkit';
import { addDoc, deleteDoc, doc, getDocs, updateDoc, where } from 'firebase/firestore';
import { books as mockBooks } from '../../assets/data/books';
import { bookFiltersType, defaultBookFilters } from '../../helpers/bookFilterParams';
import authReducer, { signIn, signOut } from '../auth/slice';
import booksReducer, {
	addBook,
	deleteBook,
	editBook,
	getBooks,
	setFilters,
} from './slice';

jest.mock('../../config/firebase');
jest.mock('../../assets/data/books');
jest.mock('firebase/firestore', () => ({
	addDoc: jest.fn(),
	collection: jest.fn(),
	deleteDoc: jest.fn(),
	doc: jest.fn(),
	getDocs: jest.fn(),
	query: jest.fn(),
	updateDoc: jest.fn(),
	where: jest.fn(),
}));

const newBook = {
	index: 4,
	author: 'Carl Sagan',
	title: 'Cosmos',
	category: ['science'],
	readingMedium: 'paper',
	yearRead: 2024,
	lastReadAt: null,
	updatedAt: '2024-01-01T00:00:00Z',
	status: 'reading',
};

const makeStore = () => configureStore({ reducer: { books: booksReducer, auth: authReducer } });
let store: ReturnType<typeof makeStore>;

const state = () => store.getState().books;
const ids = () => state().books.map(({ id }) => id);

beforeEach(() => {
	store = makeStore();
});

test('sets the search and every filter, and nothing else', () => {
	const initial = state();
	const filters: bookFiltersType = {
		query: 'dune',
		statusFilters: ['read'],
		yearReadFilters: [{ label: '2022', value: 2022 }],
		categoryFilters: [{ label: 'novel', value: 'novel' }],
		sortBy: [{ id: 'title', desc: false }],
	};

	store.dispatch(setFilters(filters));
	expect(state()).toEqual({ ...initial, ...filters });

	store.dispatch(setFilters(defaultBookFilters));
	expect(state()).toEqual(initial);
});

describe('signed out', () => {
	beforeEach(async () => {
		await store.dispatch(getBooks());
	});

	test('loads the mock books', () => {
		expect(ids()).toEqual(mockBooks.map(({ id }) => id));
		expect(state().loading).toBe(false);
	});

	test('adds, edits and deletes books without touching Firestore', async () => {
		await store.dispatch(addBook(newBook));
		expect(state().books).toHaveLength(4);
		expect(state().books[3]).toMatchObject(newBook);
		expect(state().message).toBe('Book added.');

		await store.dispatch(editBook({ ...newBook, id: 'dune', index: 1, title: 'Dune II' }));
		expect(state().books).toHaveLength(4);
		expect(state().books[0]).toMatchObject({ id: 'dune', title: 'Dune II' });
		expect(state().message).toBe('Book updated.');

		await store.dispatch(deleteBook('dune'));
		expect(ids()).not.toContain('dune');
		expect(state().books).toHaveLength(3);
		expect(state().message).toBe('Book deleted.');

		[getDocs, addDoc, updateDoc, deleteDoc].forEach((firestoreCall) =>
			expect(firestoreCall).not.toHaveBeenCalled()
		);
	});
});

describe('signed in', () => {
	const stored = (id: string, index: number) => ({
		id,
		data: () => ({ ...newBook, index, category: ['war', 'history'] }),
	});

	beforeEach(async () => {
		store.dispatch(signIn({ uid: 'user-1' }));
		(getDocs as jest.Mock).mockResolvedValue({ docs: [stored('b', 2), stored('a', 1)] });
		await store.dispatch(getBooks());
	});

	test("loads only the user's own books, in order", () => {
		expect(where).toHaveBeenCalledWith('userId', '==', 'user-1');
		expect(ids()).toEqual(['a', 'b']);
		expect(state().books[0].category).toEqual(['history', 'war']);
	});

	test("replaces the user's books with the mock books after signing out", async () => {
		store.dispatch(signOut());
		// Twice, as the mock books were usually already loaded once before signing in.
		await store.dispatch(getBooks());
		await store.dispatch(getBooks());

		expect(state().error).toBe('');
		expect(ids()).toEqual(mockBooks.map(({ id }) => id));
	});

	test('saves a new book under the user and keeps the Firestore id', async () => {
		(addDoc as jest.Mock).mockResolvedValue({ id: 'new-id' });
		await store.dispatch(addBook(newBook));

		expect((addDoc as jest.Mock).mock.calls[0][1]).toEqual({ ...newBook, userId: 'user-1' });
		expect(ids()).toEqual(['a', 'b', 'new-id']);
	});

	test('updates and deletes the right document', async () => {
		(doc as jest.Mock).mockImplementation((_db, path, id) => `${path}/${id}`);
		const edited = { ...newBook, id: 'a', index: 1, title: 'Edited' };

		await store.dispatch(editBook(edited));
		expect(updateDoc).toHaveBeenCalledWith('books/a', { ...edited, userId: 'user-1' });
		expect(state().books[0].title).toBe('Edited');

		await store.dispatch(deleteBook('b'));
		expect(deleteDoc).toHaveBeenCalledWith('books/b');
		expect(ids()).toEqual(['a']);
	});

	test('keeps the books and reports an error when Firestore fails', async () => {
		const before = state().books;
		[getDocs, addDoc, updateDoc, deleteDoc].forEach((firestoreCall) =>
			(firestoreCall as jest.Mock).mockRejectedValue(new Error('offline'))
		);

		await store.dispatch(getBooks());
		expect(state().error).toBe('Error occurred fetching the books.');
		await store.dispatch(addBook(newBook));
		expect(state().error).toBe('Error occurred adding new book.');
		await store.dispatch(editBook({ ...newBook, id: 'a' }));
		expect(state().error).toBe('Error occurred editing the book.');
		await store.dispatch(deleteBook('a'));
		expect(state().error).toBe('Error occurred deleting the book.');

		expect(state().books).toEqual(before);
		expect(state().loading).toBe(false);
	});
});
