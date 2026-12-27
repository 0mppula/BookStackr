import { act, renderHook } from '@testing-library/react';
import useBookSuggestions from './useBookSuggestions';

const respondWith = (name: string) => ({
	ok: true,
	json: async () => ({ author: 'Some Author', shelves: [{ name, count: 10 }] }),
});

const advance = (ms: number) =>
	act(async () => {
		jest.advanceTimersByTime(ms);
	});

const render = (title: string, enabled = true) =>
	renderHook(({ title, enabled }) => useBookSuggestions(title, '', enabled), {
		initialProps: { title, enabled },
	});

let fetchMock: jest.Mock;

beforeEach(() => {
	jest.useFakeTimers();
	fetchMock = jest.fn().mockResolvedValue(respondWith('philosophy'));
	global.fetch = fetchMock;
});

afterEach(() => jest.useRealTimers());

test('waits 300ms after the last change and looks up once', async () => {
	const { result, rerender } = render('Du');
	await advance(299);
	rerender({ title: 'Dune', enabled: true });
	await advance(299);
	expect(fetchMock).not.toHaveBeenCalled();

	await advance(1);
	expect(fetchMock).toHaveBeenCalledTimes(1);
	expect(fetchMock.mock.calls[0][0]).toContain('title=Dune');
	expect(result.current.status).toBe('done');
	expect(result.current.categories.map(({ value }) => value)).toEqual(['philosophy']);
	expect(result.current.author).toBe('Some Author');
});

test('ignores a slow response for a previous title', async () => {
	let resolveFirst: (value: unknown) => void = () => {};
	fetchMock
		.mockReturnValueOnce(new Promise((resolve) => (resolveFirst = resolve)))
		.mockResolvedValueOnce(respondWith('history'));

	const { result, rerender } = render('First');
	await advance(300);
	rerender({ title: 'Second', enabled: true });
	await advance(300);
	await act(async () => resolveFirst(respondWith('war')));

	expect(result.current.categories.map(({ value }) => value)).toEqual(['history']);
});

test('does nothing when disabled or without a title', async () => {
	render('Dune', false);
	render(' ');
	await advance(1000);
	expect(fetchMock).not.toHaveBeenCalled();
});

test('reports a failed lookup', async () => {
	fetchMock.mockResolvedValue({ ok: false, status: 502 });
	const { result } = render('Dune');
	await advance(300);
	expect(result.current).toEqual({ status: 'error', author: '', categories: [] });
});
