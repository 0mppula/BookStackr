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
	categories: bookCategoryType[];
}

const idle: suggestionsType = { status: 'idle', categories: [] };

/** Looks up the book on Goodreads and suggests the app categories that fit it best. */
const useSuggestedCategories = (title: string, author: string, enabled: boolean) => {
	const [suggestions, setSuggestions] = useState<suggestionsType>(idle);

	const trimmedTitle = title.trim();
	const trimmedAuthor = author.trim();

	useEffect(() => {
		if (!enabled || trimmedTitle.length < MIN_TITLE_LENGTH) {
			setSuggestions(idle);
			return;
		}

		// Drop the old suggestions right away, they belong to a different book.
		setSuggestions({ status: 'loading', categories: [] });

		const controller = new AbortController();

		const bounce = setTimeout(async () => {
			try {
				const params = new URLSearchParams({ title: trimmedTitle, author: trimmedAuthor });
				const response = await fetch(`/.netlify/functions/book-shelves?${params}`, {
					signal: controller.signal,
				});
				if (!response.ok) throw new Error(`Lookup failed with ${response.status}`);

				const { shelves }: { shelves: shelfType[] } = await response.json();
				if (controller.signal.aborted) return;

				setSuggestions({ status: 'done', categories: matchShelvesToCategories(shelves) });
			} catch (error) {
				if (!controller.signal.aborted) setSuggestions({ status: 'error', categories: [] });
			}
		}, DEBOUNCE_MS);

		return () => {
			clearTimeout(bounce);
			controller.abort();
		};
	}, [trimmedTitle, trimmedAuthor, enabled]);

	return suggestions;
};

export default useSuggestedCategories;
