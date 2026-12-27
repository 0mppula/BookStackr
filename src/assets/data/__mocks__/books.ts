import { bookType } from '../books';

// A small, stable library for tests, so that editing the real mock books cannot break them.
export const books: bookType[] = [
	{
		id: 'dune',
		index: 1,
		author: 'Frank Herbert',
		title: 'Dune',
		category: ['science fiction', 'novel'],
		readingMedium: 'paper',
		yearRead: 2022,
		lastReadAt: '2022-05-01T10:00:00Z',
		status: 'read',
	},
	{
		id: 'meditations',
		index: 2,
		author: 'Marcus Aurelius',
		title: 'Meditations',
		category: ['philosophy'],
		readingMedium: 'audio',
		yearRead: 2023,
		lastReadAt: '2023-05-01T10:00:00Z',
		status: 'read',
	},
	{
		id: 'atomic-habits',
		index: 3,
		author: 'James Clear',
		title: 'Atomic Habits',
		category: ['self help'],
		readingMedium: 'e-book',
		yearRead: 2023,
		lastReadAt: null,
		status: 'reading',
	},
];
