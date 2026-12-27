const { getBookDetails } = require('../lib/goodreads');

const MAX_INPUT_LENGTH = 200;

const respond = (statusCode, body, headers = {}) => ({
	statusCode,
	headers: { 'Content-Type': 'application/json', ...headers },
	body: JSON.stringify(body),
});

/** GET /.netlify/functions/book-details?title=...&author=... */
exports.handler = async (event) => {
	const { title = '', author = '' } = event.queryStringParameters || {};
	const trimmedTitle = title.trim().slice(0, MAX_INPUT_LENGTH);
	const trimmedAuthor = author.trim().slice(0, MAX_INPUT_LENGTH);

	if (!trimmedTitle) return respond(400, { error: 'A title is required.' });

	try {
		const details = await getBookDetails(trimmedTitle, trimmedAuthor);

		// Book details barely change, so cache them to keep the number of Goodreads requests down.
		return respond(200, details, {
			'Cache-Control': 'public, max-age=86400',
			'Netlify-CDN-Cache-Control': 'public, max-age=604800',
		});
	} catch (error) {
		console.error('Goodreads lookup failed:', error);
		return respond(502, { error: 'Could not get the book from Goodreads.' });
	}
};
