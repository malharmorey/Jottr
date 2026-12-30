import { useState } from 'react';
import dayjs from 'dayjs';
import useClipped from '../hooks/useClipped';
import { addedAt, isEdited } from '../lib/noteDates';
import type { Note } from '../api/notes';
import relativeTime from 'dayjs/plugin/relativeTime';
import useNoteModalStore from '../stores/noteModalStore';
import useAiSummaryStore from '../stores/aiSummaryStore';
import useConfirmDeleteStore from '../stores/confirmDeleteStore';
import Tooltip from './Tooltip';
import pic from '../images/astronaut.webp';
import { faWandMagicSparkles } from '@fortawesome/free-solid-svg-icons';
import { faPenToSquare, faTrashCan } from '@fortawesome/free-regular-svg-icons';
import Icon from './Icon';

dayjs.extend(relativeTime);

const iconBtn = 'cursor-pointer border-none bg-transparent p-0 leading-none';

type NoteCardProps =
	| {
			title: string;
			description: string;
			tag: string | null;
			date: number;
			id: string;
			note: Note;
	  }
	// the card for an empty list: no note, so its buttons are hidden
	| {
			title: string;
			description?: undefined;
			tag?: undefined;
			date: '';
			id?: undefined;
			note?: undefined;
	  };

function NoteCard({ title, description, tag, date, id, note }: NoteCardProps) {
	const [isOpen, setIsOpen] = useState(false);
	const { ref, isClipped } = useClipped(description ?? '', isOpen);
	const openEdit = useNoteModalStore((state) => state.openEdit);
	const openSummary = useAiSummaryStore((state) => state.open);
	const openConfirmDelete = useConfirmDeleteStore((state) => state.open);

	const time = note && !isEdited(note) ? addedAt(note) : date;

	const toggleText = () => {
		// a click that selects text must not move the text
		if (window.getSelection()?.isCollapsed === false) return;
		setIsOpen((open) => !open);
	};

	return (
		<div className='my-4'>
			<div
				className={`frost relative ${dayjs(date).isValid() ? 'mx-2' : 'mx-auto'}`}
				style={dayjs(date).isValid() ? undefined : { maxWidth: 'fit-content' }}
			>
				<Tooltip label='Summarize with AI'>
					<button
						type='button'
						className={`${iconBtn} absolute right-0 top-0 m-4 text-ai ${
							dayjs(date).isValid() ? '' : 'hidden'
						}`}
						aria-label='Summarize note'
						onClick={() => id && openSummary(id)}
					>
						<Icon icon={faWandMagicSparkles} className='icon-lg max-small:text-[21px]!' />
					</button>
				</Tooltip>
				<div className='mx-[0.3rem] my-[0.8rem] px-4 py-5 max-phone:mx-[0.2rem] max-phone:my-[1.3rem] max-small:mx-0 max-small:my-[1.4rem]'>
					<h4
						className='mb-3 wrap-break-word font-primary text-[1.8rem] font-bold leading-[1.15] max-small:text-[1.7rem]'
						id='cardTitle'
					>
						{title}
					</h4>

					<p
						ref={ref}
						onClick={isClipped ? toggleText : undefined}
						className={`mb-2 wrap-break-word font-secondary text-[1.1rem] leading-relaxed tracking-[0.01em] max-small:text-[1.05rem] ${
							isClipped ? 'cursor-pointer' : ''
						} ${note && !isOpen ? 'line-clamp-3' : ''}`}
					>
						{description}
						{!dayjs(date).isValid() && <img className='h-auto w-108 max-w-full' src={pic} alt='' />}
					</p>
					{isClipped && (
						<button
							type='button'
							aria-expanded={isOpen}
							onClick={toggleText}
							className='mb-2 cursor-pointer border-none bg-transparent p-0 font-secondary text-link'
						>
							{isOpen ? 'Show less' : 'Show more'}
						</button>
					)}
					<p className='mb-2 wrap-break-word font-primary text-[1.1rem]'>{tag}</p>
					<p className='mb-4'>
						<small className={`font-bold text-soft ${dayjs(date).isValid() ? '' : 'hidden'}`}>
							{note && isEdited(note) ? 'Edited' : 'Added'}{' '}
							{dayjs(time).startOf('minute').fromNow()}
						</small>
					</p>

					<Tooltip label='Edit note'>
						<button
							type='button'
							className={`${iconBtn} text-edit ${dayjs(date).isValid() ? '' : 'hidden'}`}
							aria-label='Edit note'
							onClick={() => note && openEdit(note)}
						>
							<Icon icon={faPenToSquare} className='icon-lg max-small:text-[21px]!' />
						</button>
					</Tooltip>

					<Tooltip label='Delete note'>
						<button
							type='button'
							className={`${iconBtn} mx-6 text-delete ${dayjs(date).isValid() ? '' : 'hidden'}`}
							aria-label='Delete note'
							onClick={() => id && openConfirmDelete(id)}
						>
							<Icon icon={faTrashCan} className='icon-lg max-small:text-[21px]!' />
						</button>
					</Tooltip>
				</div>
			</div>
		</div>
	);
}

export default NoteCard;
