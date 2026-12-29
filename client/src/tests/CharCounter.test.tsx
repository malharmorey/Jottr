import { render, screen } from '@testing-library/react';
import CharCounter from '../Components/CharCounter';

describe('CharCounter', () => {
	it('shows the current length out of the max', () => {
		render(<CharCounter value='hello' max={200} />);
		expect(screen.getByText('5/200')).toBeInTheDocument();
	});

	it.each([
		[180, 'text-[#f8f9fa]'],
		[181, 'text-[#dc3545]'],
	])('shows %i of 200 in the right colour', (length, colour) => {
		render(<CharCounter value={'x'.repeat(length)} max={200} />);
		expect(screen.getByText(`${length}/200`)).toHaveClass(colour);
	});
});
