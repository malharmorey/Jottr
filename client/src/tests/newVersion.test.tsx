import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import useNoteModalStore from '../stores/noteModalStore';
import usePendingDeleteStore from '../stores/pendingDeleteStore';
import { renderWithProviders } from './renderWithProviders';

const page = (name: string) =>
	`<html><head><script type="module" src="/assets/index-${name}.js"></script></head></html>`;

const script = document.createElement('script');
script.type = 'module';
script.setAttribute('src', '/assets/index-old1.js');
document.head.append(script);
const { default: NewVersion } = await import('../Components/NewVersion');
script.remove();

const text = /new version of jottr/i;
const liveSiteHas = (html: string) =>
	vi.spyOn(globalThis, 'fetch').mockImplementation(() => Promise.resolve(new Response(html)));
const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 20)));

describe('the new version popup', () => {
	it('shows when the live site has another version', async () => {
		liveSiteHas(page('new2'));
		renderWithProviders(<NewVersion />);
		expect(await screen.findByText(text)).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Refresh' })).toBeInTheDocument();
	});

	it.each([
		['the same version', page('old1')],
		['a page without our script', '<html>Service down</html>'],
	])('stays away for %s', async (_case, html) => {
		const fetchSpy = liveSiteHas(html);
		renderWithProviders(<NewVersion />);
		await settle();
		expect(fetchSpy).toHaveBeenCalled();
		expect(screen.queryByText(text)).not.toBeInTheDocument();
	});

	it('stays away without a connection', async () => {
		vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));
		renderWithProviders(<NewVersion />);
		await settle();
		expect(screen.queryByText(text)).not.toBeInTheDocument();
	});

	it('goes away with Later', async () => {
		liveSiteHas(page('new2'));
		renderWithProviders(<NewVersion />);
		await userEvent.setup().click(await screen.findByRole('button', { name: 'Later' }));
		await settle();
		expect(screen.queryByText(text)).not.toBeInTheDocument();
	});

	it.each([
		[
			'a note is open',
			() => useNoteModalStore.getState().openAdd(),
			() => useNoteModalStore.getState().close(),
		],
		[
			'an undo waits',
			() => usePendingDeleteStore.getState().add('n1'),
			() => usePendingDeleteStore.getState().remove('n1'),
		],
	])('waits while %s', async (_case, begin, end) => {
		liveSiteHas(page('new2'));
		renderWithProviders(<NewVersion />);
		await screen.findByText(text);
		act(begin);
		expect(screen.queryByText(text)).not.toBeInTheDocument();
		act(end);
		expect(screen.getByText(text)).toBeInTheDocument();
	});
});
