import { render, screen, waitFor } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import AppLayout from '../Components/AppLayout';
import Home from '../Components/Home';
import Login from '../Components/Login';
import { jsonReply, mockFetch, toReply, urlOf } from './mockFetch';
import { makeToken } from './renderWithProviders';

// Needs the data router of the app: MemoryRouter hides a bar that does not follow the login
const showApp = () => {
	const router = createMemoryRouter(
		[
			{
				element: <AppLayout />,
				children: [
					{ index: true, element: <Home title='Home' /> },
					{ path: 'login', element: <Login title='Login' /> },
				],
			},
		],
		{ initialEntries: ['/login'] }
	);
	render(
		<QueryClientProvider client={new QueryClient()}>
			<RouterProvider router={router} />
		</QueryClientProvider>
	);
};

const logIn = async (user: UserEvent) => {
	await user.type(await screen.findByLabelText('Username'), 'someone@example.com');
	await user.type(screen.getByLabelText('Password'), 'Secret1@');
	await user.click(screen.getByRole('button', { name: 'Log In' }));
};

const logOut = async (user: UserEvent, name: string) => {
	await user.click(await screen.findByRole('button', { name }));
	await user.click(await screen.findByRole('menuitem', { name: 'Logout' }));
};

it('the top bar shows the user after login and not after logout', async () => {
	const user = userEvent.setup();
	mockFetch({ success: true, authToken: makeToken('Alice'), notes: [], nextCursor: null });
	showApp();
	expect(screen.queryByRole('button', { name: 'Alice' })).not.toBeInTheDocument();

	await logIn(user);
	await logOut(user, 'Alice');
	await waitFor(() =>
		expect(screen.queryByRole('button', { name: 'Alice' })).not.toBeInTheDocument()
	);
});

it('the next user does not see the notes of the user before', async () => {
	const user = userEvent.setup();
	const note = { _id: 'n1', title: 'Diary', description: 'Secret', tag: 'x', date: Date.now() };
	let name = 'Alice';
	vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
		if (urlOf(url).includes('/login')) {
			return Promise.resolve(jsonReply({ success: true, authToken: makeToken(name) }));
		}
		// the notes of Bob never come, so a fast reply can not hide old notes
		if (name === 'Bob') return new Promise(() => {});
		return Promise.resolve(jsonReply({ success: true, notes: [toReply(note)], nextCursor: null }));
	});
	showApp();
	await logIn(user);
	expect(await screen.findByText('Diary')).toBeInTheDocument();
	await logOut(user, 'Alice');

	name = 'Bob';
	await logIn(user);
	await screen.findByRole('button', { name: 'Bob' });
	expect(screen.queryByText('Diary')).not.toBeInTheDocument();
});
