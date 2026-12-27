# AGENTS.md

Guidance for coding agents working on BookStackr, a book tracking app. See [readme.md](readme.md) for what the app does.

## Stack

React 18, TypeScript, Redux Toolkit, react-select and Chart.js on Create React App. Firebase handles Google sign-in and Firestore. Hosted on Netlify, with one serverless function.

## Commands

| Command | Purpose |
| --- | --- |
| `npm ci` | Install dependencies |
| `npm start` | Dev server, also serves the Netlify function (see below) |
| `CI=true npm test` | Run all tests once |
| `npx tsc --noEmit -p .` | Type check |
| `npm run build` | Production build |

Firebase reads its config from the `REACT_APP_FIREBASE_*` variables listed in `src/config/firebase.ts`. Put them in `.env`, which is git-ignored. Without real credentials, placeholder values are enough to run the signed-out app, which uses the mock books in `src/assets/data/books.ts`.

GitHub Actions runs the type check and the tests on every pull request (`.github/workflows/tests.yml`).

`npm run build` prints existing ESLint warnings. With `CI=true` those warnings fail the build.

## Layout

- `src/Pages`, `src/components`: pages and UI. Forms are in `components/Modals` and `components/FormComponents`.
- `src/features`: Redux slices and selectors.
- `src/assets/data/bookSelectValues.ts`: the categories, mediums and statuses. This is the only list of categories.
- `src/assets/styles`: global CSS. Colors are CSS variables in `index.css`.
- `netlify/functions`: serverless functions. `netlify/lib`: code they share.
- `src/setupProxy.js`: mounts the function on the dev server. A new function must be added here too.

## Goodreads suggestions

The Add Book form fills in the author and up to 3 categories from the title. The Edit Book form deliberately does not.

1. `src/hooks/useBookSuggestions.ts` waits 300ms after the title, or an author typed by the user, changes and then calls the function.
2. `netlify/functions/book-details.js` finds the book through Goodreads' autocomplete JSON, which also gives the first author, and reads shelf names and vote counts from its `/work/shelves/<workId>` page. It has to run on a server because Goodreads sends no CORS headers. The parsing is in `netlify/lib/goodreads.js`.
3. `src/helpers/matchShelvesToCategories.ts` keeps the shelves that match an app category, most voted first.

Rules to preserve:

- Only suggest categories that exist in `bookCategories`.
- Never overwrite an author or categories the user entered by hand.
- A failed lookup must never block adding a book.

When adding a category, also add its common Goodreads spellings to `shelfAliases` if they differ from the category value.

The book page (`/book/show/<id>`) also lists genres, but it is not usable: Goodreads answers most automated requests for it with a bot challenge (HTTP 202, empty body). Do not try to bypass that.

Goodreads has no public API for this, so a markup change can break the parsing. The function then returns a 502 and the form asks the user to select manually. Goodreads' `robots.txt` disallows `/work`, so keep requests user-triggered, debounced and cached. Do not add bulk or background crawling.

## Book filters and sorting

The search, status, year and category filters of the books page are in the URL, for example
`/books?q=dune&status=read&year=2022&category=novel&category=war`. Several values repeat the parameter, defaults are left out, and `status=none` means that every status is unchecked.

The sort order is there too: `sort=title` is ascending and `sort=-title` descending. Several `sort` parameters sort by several columns. The column names are in `src/helpers/bookSort.ts`. Clearing the filters keeps the sort order. The page number is not in the URL.

The URL is the source of truth. Change filters and sorting only through `src/hooks/useBookFilterParams.ts`, which updates the URL and then copies it to the store for the selectors. The parsing is in `src/helpers/bookFilterParams.ts`. A new filter must be added to both functions there.

## Conventions

- Tabs, single quotes, semicolons, and lines up to about 100 characters.
- Components are typed as `FC<Props>` and exported as default. Type names start in lowercase (`bookType`), except component props.
- Category values are lowercase, labels are title case.
- Reuse `TextInput`, `SelectInput` and the existing CSS variables before adding new UI.
- Tests sit next to the code as `*.test.ts`. Jest only finds tests under `src`, so tests for `netlify/lib` are in `src/helpers`. Tests must not call Goodreads.
- `src/App.test.tsx` covers the main user flows through the whole app. Tests replace Firebase and the mock books with `jest.mock` and the files in the `__mocks__` folders, so they never connect to Firebase.
- Feature branches are named `FEATURE/<short-description>`.
