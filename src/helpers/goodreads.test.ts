/** @jest-environment node */
import { getBookDetails, parseShelves, pickBook } from '../../netlify/lib/goodreads';

const book = (bookTitleBare: string, name: string) => ({ bookTitleBare, author: { name } });

test('parses shelf names and vote counts', () => {
	const html = `
		<div class="shelfStat"><div>
			<a class="mediumText actionLinkLite" href="/genres/philosophy">philosophy</a>
		</div><div class="smallText">
			1,462 people
		</div></div>
		<div class="shelfStat"><div>
			<a class="mediumText actionLinkLite" href="/genres/war">war</a>
		</div><div class="smallText">1 person</div></div>`;

	expect(parseShelves(html)).toEqual([
		{ name: 'philosophy', count: 1462 },
		{ name: 'war', count: 1 },
	]);
	expect(parseShelves('<html></html>')).toEqual([]);
});

test('skips third party summaries', () => {
	const original = book('Atomic Habits', 'James Clear');
	const results = [book('Summary of Atomic Habits', 'Key Notes'), original];

	expect(pickBook(results, 'atomic habits', '')).toBe(original);
});

test('requires the author to match when one is given', () => {
	const results = [book('Meditations', 'Marcus Aurelius'), book('1984', 'Émile Zola')];

	expect(pickBook(results, 'x', 'emile zola')).toBe(results[1]);
	expect(pickBook(results, 'x', 'M. Aurel')).toBe(results[0]);
	expect(pickBook(results, 'x', 'Stephen King')).toBeUndefined();
});

test('returns the author with clean spacing, and nothing for an unknown book', async () => {
	const result = { ...book('The Talisman', 'Stephen  King'), workId: '1', ratingsCount: 5 };
	const html =
		'<div class="shelfStat"><a href="/genres/fiction">fiction</a> 7 people</div>';

	global.fetch = jest.fn(async (url: string) => ({
		ok: true,
		json: async () => (url.includes('Talisman') ? [result] : []),
		text: async () => html,
	})) as unknown as typeof fetch;

	expect(await getBookDetails('The Talisman', '')).toEqual({
		author: 'Stephen King',
		shelves: [{ name: 'fiction', count: 7 }],
	});
	expect(await getBookDetails('zzqqxxyy', '')).toEqual({ author: '', shelves: [] });
});
