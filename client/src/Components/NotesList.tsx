import { useEffect } from 'react';
import { useNotes } from '../hooks/useNotes';
import { useSearchNotes } from '../hooks/useSearchNotes';
import useInView from '../hooks/useInView';
import useMinuteTick from '../hooks/useMinuteTick';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import { groupOf } from '../lib/noteDates';
import useListViewStore from '../stores/listViewStore';
import NoteCard from './NoteCard';
import Shimmer from './Shimmer';

type NotesListProps = { searchQuery?: string };

function NotesList({ searchQuery = '' }: NotesListProps) {
	const isSearching = searchQuery.length > 0;
	useMinuteTick();
	const { sort, group } = useListViewStore();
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

	const headings: string[] = [];
	const [animationParent] = useAutoAnimate({
		duration: 400,
		easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
	});
	const [sentinelRef, sentinelInView] = useInView();

	useEffect(() => {
		if (sentinelInView && hasNextPage && !isFetchingNextPage) void fetchNextPage();
	}, [sentinelInView, hasNextPage, isFetchingNextPage, fetchNextPage]);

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
					notesArray.flatMap((note, index) => {
						const heading = groupOf(note, sort, group);
						const before = notesArray[index - 1];
						const isNewGroup = heading && (!before || groupOf(before, sort, group) !== heading);
						if (isNewGroup) headings.push(heading);
						// the same heading can come two times when a clock is wrong
						const repeat = headings.filter((item) => item === heading).length;
						return [
							isNewGroup && (
								<h3
									key={`${heading} ${repeat}`}
									className='mt-3 w-full px-3 font-secondary text-[1.15rem] font-semibold text-white/70'
								>
									{heading}
								</h3>
							),
							<div className='w-full md:w-1/2' key={note._id}>
								<NoteCard
									title={note.title ? note.title : 'No title available'}
									description={note.description ? note.description : 'No description available'}
									tag={note.tag}
									date={note.date}
									id={note._id}
									note={note}
								/>
							</div>,
						];
					})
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
