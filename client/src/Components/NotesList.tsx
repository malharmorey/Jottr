import { useEffect } from 'react';
import { useNotes } from '../hooks/useNotes';
import { useSearchNotes } from '../hooks/useSearchNotes';
import useInView from '../hooks/useInView';
import useMinuteTick from '../hooks/useMinuteTick';
import useAlertStore from '../stores/alertStore';
import useAuth from '../hooks/useAuth';
import { useNavigate } from 'react-router';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import NoteCard from './NoteCard';
import Shimmer from './Shimmer';

type NotesListProps = { searchQuery?: string };

function NotesList({ searchQuery = '' }: NotesListProps) {
	const isSearching = searchQuery.length > 0;
	useMinuteTick();
	const allNotes = useNotes();
	const searchResults = useSearchNotes(searchQuery);
	const {
		data: notesArray = [],
		isLoading,
		isError,
		isPaused,
		fetchNextPage,
		hasNextPage,
		isFetchingNextPage,
	} = isSearching ? searchResults : allNotes;
	const showAlert = useAlertStore((state) => state.showAlert);
	const { isLoggedIn } = useAuth();

	const [animationParent] = useAutoAnimate({
		duration: 400,
		easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
	});
	const [sentinelRef, sentinelInView] = useInView();

	const navigate = useNavigate();

	useEffect(() => {
		if (!isLoggedIn) {
			void navigate('/login');
			showAlert('Please login first', 'danger');
		}
	}, [isLoggedIn, navigate, showAlert]);

	useEffect(() => {
		if (sentinelInView && hasNextPage && !isFetchingNextPage) void fetchNextPage();
	}, [sentinelInView, hasNextPage, isFetchingNextPage, fetchNextPage]);

	if (!isLoggedIn) return null;

	return (
		<>
			<div className='flex flex-wrap items-start' ref={animationParent}>
				{isLoading ? (
					<Shimmer />
				) : notesArray.length === 0 ? (
					isSearching ? (
						<p className='mx-2 my-8 w-full text-center font-secondary text-[1.05rem] text-white/60'>
							{isError || isPaused
								? 'The search did not work. Please try again.'
								: 'No notes match your search.'}
						</p>
					) : (
						<div className='w-full'>
							<NoteCard title={'Nothing in Here, but you and me'} date={''} />
						</div>
					)
				) : (
					notesArray.map((note) => (
						<div className='w-full md:w-1/2' key={note._id}>
							<NoteCard
								title={note.title ? note.title : 'No title available'}
								description={note.description ? note.description : 'No description available'}
								tag={note.tag}
								date={note.date}
								id={note._id}
								note={note}
							/>
						</div>
					))
				)}
			</div>
			{isFetchingNextPage && (
				<div className='flex flex-wrap items-start'>
					<Shimmer />
				</div>
			)}
			{!isSearching && !isLoading && !hasNextPage && notesArray.length > 0 && (
				<p className='my-8 text-center font-secondary text-[1.05rem] text-white/60'>
					No more notes down here. Just you and me again.
				</p>
			)}
			<div ref={sentinelRef} aria-hidden='true'></div>
		</>
	);
}

export default NotesList;
