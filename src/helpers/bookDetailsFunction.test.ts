/** @jest-environment node */
import { handler } from '../../netlify/functions/book-details';
import { getBookDetails } from '../../netlify/lib/goodreads';

jest.mock('../../netlify/lib/goodreads', () => ({ getBookDetails: jest.fn() }));

const lookup = getBookDetails as jest.Mock;
const call = (queryStringParameters?: Record<string, string>) => handler({ queryStringParameters });

test('requires a title', async () => {
	expect((await call()).statusCode).toBe(400);
	expect((await call({ title: '  ' })).statusCode).toBe(400);
	expect(lookup).not.toHaveBeenCalled();
});

test('returns cacheable book details for trimmed, length-limited input', async () => {
	const details = { author: 'Frank Herbert', shelves: [{ name: 'fiction', count: 7 }] };
	lookup.mockResolvedValue(details);

	const response = await call({ title: ' Dune ', author: 'x'.repeat(500) });

	expect(lookup).toHaveBeenCalledWith('Dune', 'x'.repeat(200));
	expect(response.statusCode).toBe(200);
	expect(JSON.parse(response.body)).toEqual(details);
	expect(response.headers).toMatchObject({ 'Cache-Control': 'public, max-age=86400' });
});

test('answers 502 without caching when Goodreads fails', async () => {
	jest.spyOn(console, 'error').mockImplementation(() => {});
	lookup.mockRejectedValue(new Error('blocked'));

	const response = await call({ title: 'Dune' });

	expect(response.statusCode).toBe(502);
	expect(response.headers).not.toHaveProperty('Cache-Control');
});
