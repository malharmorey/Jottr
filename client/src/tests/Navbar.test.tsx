import { screen } from '@testing-library/react';
import Navbar from '../Components/Navbar';
import { renderWithProviders } from './renderWithProviders';

describe('Navbar', () => {
	it('always shows the brand and the Home / About links', () => {
		renderWithProviders(<Navbar />);
		expect(screen.getByRole('link', { name: /home/i })).toBeInTheDocument();
		expect(screen.getByRole('link', { name: /about/i })).toBeInTheDocument();
	});

	it('hides the user menu when logged out', () => {
		renderWithProviders(<Navbar />);
		expect(screen.queryByRole('button', { name: /user/i })).not.toBeInTheDocument();
	});
});
