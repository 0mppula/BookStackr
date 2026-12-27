// Used by tests that call jest.mock('./config/firebase'), so they never connect to Firebase.
export const db = {};
export const googleProvider = {};

// Reports a signed-out user, so the app loads the mock books.
export const auth = {
	onAuthStateChanged: (callback: (user: null) => void) => {
		callback(null);
		return () => {};
	},
};
