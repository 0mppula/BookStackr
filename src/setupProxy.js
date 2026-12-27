// Loaded automatically by `npm start`. Serves the Netlify function from the dev server, so
// that the Goodreads lookup works locally without the Netlify CLI.
const { handler } = require('../netlify/functions/book-details');

module.exports = (app) => {
	app.get('/.netlify/functions/book-details', async (req, res) => {
		const { statusCode, headers, body } = await handler({ queryStringParameters: req.query });
		res.status(statusCode).set(headers).send(body);
	});
};
