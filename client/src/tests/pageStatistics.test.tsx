import { act, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { render } from '@testing-library/react';
import About from '../Components/About';
import RouteError from '../Components/RouteError';
import { track } from '../lib/statistics';
import { FakeIntersectionObserver } from './fakeBrowser';
import { renderWithProviders } from './renderWithProviders';

vi.mock(import('../lib/statistics'), async (original) => ({
	...(await original()),
	track: vi.fn<typeof track>(),
}));

beforeEach(() => vi.mocked(track).mockClear());

it('tells about an address that does not exist', async () => {
	const router = createMemoryRouter([{ path: '*', element: <RouteError /> }], {
		initialEntries: ['/nope'],
	});
	render(<RouterProvider router={router} />);
	await screen.findByText(/lost in space/i);
	expect(track).toHaveBeenCalledExactlyOnceWith('page not found');
});

it('tells one time which part of the about page a visitor saw', () => {
	renderWithProviders(<About title='About' />);
	expect(track).not.toHaveBeenCalled();
	const part = document.querySelector('[data-part="signup"]');
	if (!part) throw new Error('No part');
	for (let i = 0; i < 2; i++) {
		act(() => FakeIntersectionObserver.all.forEach((observer) => observer.show(part)));
	}
	expect(track).toHaveBeenCalledExactlyOnceWith('about part seen', { part: 'signup' });
});
