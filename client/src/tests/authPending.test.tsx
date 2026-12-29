import type { ReactElement } from 'react';
import { screen } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import AlertToaster from '../Components/AlertToaster';
import Login from '../Components/Login';
import SignUp from '../Components/SignUp';
import { jsonReply } from './mockFetch';
import { renderWithProviders } from './renderWithProviders';

const cases: [name: string, page: ReactElement, label: string, busyLabel: string][] = [
	['Login', <Login key='l' title='Login' />, 'Log In', 'Logging in…'],
	['SignUp', <SignUp key='s' title='Sign Up' />, 'Sign Up', 'Signing up…'],
];

const fillAndSubmit = async (user: UserEvent, label: string) => {
	const name = screen.queryByLabelText(/full name/i);
	if (name) await user.type(name, 'Jane Doe');
	await user.type(screen.getByLabelText(/username/i), 'jane@example.com');
	await user.type(screen.getByLabelText('Password'), 'Secret1@');
	await user.click(screen.getByRole('button', { name: label }));
};

describe.each(cases)('%s while the request runs', (_name, page, label, busyLabel) => {
	it('shows progress, sends one request, and works again after an error', async () => {
		const user = userEvent.setup();
		const { promise, resolve: answer } = Promise.withResolvers<Response>();
		const fetchSpy = vi.spyOn(globalThis, 'fetch').mockReturnValue(promise);
		renderWithProviders(page);

		await fillAndSubmit(user, label);
		const button = await screen.findByRole('button', { name: busyLabel });
		expect(button).toBeDisabled();
		await user.click(button);
		await user.type(screen.getByLabelText('Password'), '{Enter}');
		expect(fetchSpy).toHaveBeenCalledTimes(1);

		answer(jsonReply({ success: false, message: 'Nope' }, false));
		expect(await screen.findByRole('button', { name: label })).toBeEnabled();
	});

	it('shows an error when the connection is off', async () => {
		const user = userEvent.setup();
		vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));
		renderWithProviders(
			<>
				<AlertToaster />
				{page}
			</>
		);
		window.dispatchEvent(new Event('offline'));

		try {
			await fillAndSubmit(user, label);
			expect(await screen.findByText(/^unable to/i)).toBeInTheDocument();
			expect(screen.getByRole('button', { name: label })).toBeEnabled();
		} finally {
			window.dispatchEvent(new Event('online'));
		}
	});
});
