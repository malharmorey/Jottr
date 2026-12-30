import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Login from '../Components/Login';
import AlertToaster from '../Components/AlertToaster';
import { renderWithProviders } from './renderWithProviders';
import { mockFetchOnce } from './mockFetch';

describe('Login', () => {
	it('shows an error toast when the credentials are wrong', async () => {
		const user = userEvent.setup();
		mockFetchOnce({ success: false, message: 'Incorrect password' }, false);
		renderWithProviders(
			<>
				<AlertToaster />
				<Login title='Login' />
			</>
		);

		await user.type(screen.getByLabelText(/username/i), 'jane@example.com');
		await user.type(screen.getByLabelText(/password/i), 'wrongpass');
		await user.click(screen.getByRole('button', { name: /log in/i }));

		expect(await screen.findByText(/incorrect password/i)).toBeInTheDocument();
		expect(localStorage.getItem('user')).toBeNull();
	});
});
