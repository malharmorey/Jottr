import { useState } from 'react';
import useDocumentTitle from '../hooks/useDocumentTitle';
import useDebouncedValue from '../hooks/useDebouncedValue';
import SearchBar from './SearchBar';
import SortMenu from './SortMenu';
import NotesList from './NotesList';
import NoteModal from './NoteModal';
import AiSummaryModal from './AiSummaryModal';
import ConfirmDeleteModal from './ConfirmDeleteModal';
import ScrollToTopBtn from './ScrollToTopBtn';

type HomeProps = { title: string };

const Home = ({ title }: HomeProps) => {
	useDocumentTitle(`Jottr | ${title}`);
	const [query, setQuery] = useState('');
	const [searchOpen, setSearchOpen] = useState(false);
	const debouncedQuery = useDebouncedValue(query.trim());

	return (
		<>
			<div className='mx-2 flex items-center justify-between gap-2'>
				<h2
					className={`min-w-0 overflow-hidden whitespace-nowrap font-secondary text-[2.1rem] font-semibold transition-[max-width,opacity] duration-300 ease-pro max-phone:text-[2rem] max-small:text-[1.8rem] md:max-w-none md:opacity-100 ${
						searchOpen ? 'max-w-0 opacity-0' : 'max-w-64 opacity-100'
					}`}
				>
					Your Notes
				</h2>
				<div className='flex shrink-0 items-center gap-2'>
					<SearchBar
						value={query}
						onChange={setQuery}
						open={searchOpen}
						onOpen={() => setSearchOpen(true)}
						onClose={() => setSearchOpen(false)}
					/>
					<SortMenu />
				</div>
			</div>
			<NotesList searchQuery={debouncedQuery} />
			<ScrollToTopBtn />
			<NoteModal />
			<AiSummaryModal />
			<ConfirmDeleteModal />
		</>
	);
};

export default Home;
