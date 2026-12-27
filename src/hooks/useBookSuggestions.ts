import { useEffect, useState } from 'react';
import {
	bookCategoryType,
	matchShelvesToCategories,
	shelfType,
} from '../helpers/matchShelvesToCategories';

const DEBOUNCE_MS = 300;
const MIN_TITLE_LENGTH = 2;

interface suggestionsType {
	status: 'idle' | 'loading' | 'done' | 'error';
	author: string;
	categories: bookCategoryType[];
}

const idle: suggestionsType = { status: 'idle', author: '', categories: [] };

/** Looks up the book on Goodreads and suggests its author and the app categories that fit best. */
const useBookSuggestions = (title: string, author: string, enabled: boolean) => {
	const [suggestions, setSuggestions] = useState<suggestionsType>(idle);

	const trimmedTitle = title.trim();
	const trimmedAuthor = author.trim();

	useEffect(() => {
		if (!enabled || trimmedTitle.length < MIN_TITLE_LENGTH) {
			setSuggestions(idle);
			return;
		}

		// Drop the old suggestions right away, they belong to a different book.
		setSuggestions({ ...idle, status: 'loading' });

		const controller = new AbortController();

		const bounce = setTimeout(async () => {
			try {
				const params = new URLSearchParams({ title: trimmedTitle, author: trimmedAuthor });
				const response = await fetch(`/.netlify/functions/book-details?${params}`, {
					signal: controller.signal,
				});
				if (!response.ok) throw new Error(`Lookup failed with ${response.status}`);

				const details: { author: string; shelves: shelfType[] } = await response.json();
				if (controller.signal.aborted) return;

				setSuggestions({
					status: 'done',
					author: details.author,
					categories: matchShelvesToCategories(details.shelves),
				});
			} catch (error) {
				if (!controller.signal.aborted) setSuggestions({ ...idle, status: 'error' });
			}
		}, DEBOUNCE_MS);

		return () => {
			clearTimeout(bounce);
			controller.abort();
		};
	}, [trimmedTitle, trimmedAuthor, enabled]);

	return suggestions;
};

export default useBookSuggestions;
