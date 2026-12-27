const BASE_URL = 'https://www.goodreads.com';
// Netlify kills synchronous functions after 10s, so give up on Goodreads before that.
const LOOKUP_TIMEOUT_MS = 8000;

const normalize = (text) =>
	String(text || '')
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.replace(/[^\p{L}\p{N}]+/gu, ' ')
		.trim();

// Goodreads lists plenty of third party summaries that would otherwise shadow the real book.
const isSummary = (title) => /^(a )?(summary|study guide|workbook)\b/.test(normalize(title));

// Every typed word (initials aside) must start a word in the author name, so "Byu" matches
// "Byung-Chul Han" while the author is still being typed.
const authorMatches = (typedAuthor, bookAuthor) => {
	const words = normalize(typedAuthor).split(' ');
	const significantWords = words.filter((word) => word.length > 1);
	const bookWords = normalize(bookAuthor).split(' ');

	return (significantWords.length ? significantWords : words).every((word) =>
		bookWords.some((bookWord) => bookWord.startsWith(word))
	);
};

// Results are in Goodreads relevance order, so the first acceptable one is the best one.
const pickBook = (results, title, author) =>
	results.find(
		(book) =>
			(isSummary(title) || !isSummary(book.bookTitleBare)) &&
			(!author || authorMatches(author, book.author?.name))
	);

const parseShelves = (html) =>
	html
		.split('class="shelfStat"')
		.slice(1)
		.map((block) => {
			const name = block.match(/<a[^>]*href="\/genres\/[^"]*"[^>]*>([^<]+)<\/a>/);
			const count = block.match(/([\d,]+)\s+(?:people|person)/);

			return name && count
				? { name: name[1].trim(), count: Number(count[1].replace(/,/g, '')) }
				: null;
		})
		.filter(Boolean);

const request = async (path, signal) => {
	const response = await fetch(`${BASE_URL}${path}`, { signal });
	if (!response.ok) throw new Error(`Goodreads responded with ${response.status}`);
	return response;
};

const searchBooks = async (query, signal) => {
	const params = new URLSearchParams({ format: 'json', q: query });
	return (await request(`/book/auto_complete?${params}`, signal)).json();
};

const findBook = async (title, author, signal) => {
	// Searching by title alone ranks best, adding the author favours books *about* the book.
	const book = pickBook(await searchBooks(title, signal), title, author);
	if (book || !author) return book;

	// Very short titles such as "It" are only found together with the author.
	const results = await searchBooks(`${title} ${author}`, signal);
	const typedTitle = ` ${normalize(title)} `;

	return pickBook(
		results.filter((result) => ` ${normalize(result.bookTitleBare)} `.includes(typedTitle)),
		title,
		author
	);
};

/**
 * Returns the author and the shelves people have put the book on:
 * { author: 'Byung-Chul Han', shelves: [{ name: 'philosophy', count: 1462 }, ...] }
 */
const getBookDetails = async (title, author) => {
	const signal = AbortSignal.timeout(LOOKUP_TIMEOUT_MS);
	const book = await findBook(title, author, signal);
	if (!book) return { author: '', shelves: [] };

	const workId = Number(book.workId);
	if (!Number.isInteger(workId)) throw new Error('Unexpected Goodreads work id');

	const shelves = parseShelves(await (await request(`/work/shelves/${workId}`, signal)).text());

	// A rated book always has shelves. None means we were blocked or the page markup changed.
	if (!shelves.length && book.ratingsCount > 0) {
		throw new Error('Could not read any shelves from the Goodreads page');
	}

	// Goodreads only gives the first author of a book here. Some names have repeated spaces.
	const firstAuthor = (book.author?.name || '').replace(/\s+/g, ' ').trim();

	return { author: firstAuthor, shelves };
};

module.exports = { getBookDetails, parseShelves, pickBook };
