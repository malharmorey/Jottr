import { readFileSync } from 'node:fs';
import { screen } from '@testing-library/react';
import NoteCard from '../Components/NoteCard';
import ScrollToTopBtn from '../Components/ScrollToTopBtn';
import { renderWithProviders } from './renderWithProviders';

describe('icons', () => {
	it('come from our own build, not from another site', () => {
		expect(readFileSync('index.html', 'utf8')).not.toMatch(/<script[^>]+https?:/);
	});

	it('are drawn inside each icon button', () => {
		const note = { _id: 'n1', title: 'Trip', description: 'Pack bags', tag: 'x', date: Date.now() };
		renderWithProviders(
			<>
				<NoteCard {...note} id={note._id} note={note} />
				<ScrollToTopBtn />
			</>
		);
		for (const name of ['Summarize note', 'Edit note', 'Delete note', 'Scroll to top']) {
			expect(screen.getByLabelText(name).querySelector('svg path')).toBeInTheDocument();
			expect(screen.getByLabelText(name).querySelector('svg')).toHaveAttribute(
				'aria-hidden',
				'true'
			);
		}
	});
});
