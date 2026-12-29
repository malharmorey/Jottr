import dayjs from 'dayjs';
import type { Note } from '../api/notes';
import relativeTime from 'dayjs/plugin/relativeTime';
import useNoteModalStore from '../stores/noteModalStore';
import useAiSummaryStore from '../stores/aiSummaryStore';
import useConfirmDeleteStore from '../stores/confirmDeleteStore';
import Tooltip from './Tooltip';
import pic from '../images/astronaut.webp';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faWandMagicSparkles } from '@fortawesome/free-solid-svg-icons';
import { faPenToSquare, faTrashCan } from '@fortawesome/free-regular-svg-icons';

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
	const openEdit = useNoteModalStore((state) => state.openEdit);
	const openSummary = useAiSummaryStore((state) => state.open);
	const openConfirmDelete = useConfirmDeleteStore((state) => state.open);

	return (
		<div className='my-4'>
			<div
				className={`frost relative ${dayjs(date).isValid() ? 'mx-2' : 'mx-auto'}`}
				style={dayjs(date).isValid() ? undefined : { maxWidth: 'fit-content' }}
			>
				<Tooltip label='Summarize with AI'>
					<button
						type='button'
						className={`${iconBtn} absolute right-0 top-0 m-4 text-[#0dcaf0] ${
							dayjs(date).isValid() ? '' : 'hidden'
						}`}
						aria-label='Summarize note'
						onClick={() => id && openSummary(id)}
					>
						<FontAwesomeIcon
							icon={faWandMagicSparkles}
							size='lg'
							widthAuto
							className='max-[400px]:text-[21px]!'
						/>
					</button>
				</Tooltip>
				<div className='mx-[0.3rem] my-[0.8rem] px-4 py-5 max-[500px]:mx-[0.2rem] max-[500px]:my-[1.3rem] max-[400px]:mx-0 max-[400px]:my-[1.4rem]'>
					<h4
						className='mb-3 wrap-break-word font-primary text-[1.8rem] font-bold leading-[1.15] max-[400px]:text-[1.7rem]'
						id='cardTitle'
					>
						{title}
					</h4>

					<p className='mb-2 wrap-break-word font-secondary text-[1.1rem] leading-relaxed tracking-[0.01em] max-[400px]:text-[1.05rem]'>
						{description}
						{!dayjs(date).isValid() && <img className='h-auto w-108 max-w-full' src={pic} alt='' />}
					</p>
					<p className='mb-2 wrap-break-word font-primary text-[1.1rem]'>{tag}</p>
					<p className='mb-4'>
						<small
							className={`font-bold text-[rgb(217,216,216)] ${
								dayjs(date).isValid() ? '' : 'hidden'
							}`}
						>
							Updated {dayjs(date).isValid() ? dayjs(date).startOf('minute').fromNow() : 'long ago'}
						</small>
					</p>

					<Tooltip label='Edit note'>
						<button
							type='button'
							className={`${iconBtn} text-[#ffc107] ${dayjs(date).isValid() ? '' : 'hidden'}`}
							aria-label='Edit note'
							onClick={() => note && openEdit(note)}
						>
							<FontAwesomeIcon
								icon={faPenToSquare}
								size='lg'
								widthAuto
								className='max-[400px]:text-[21px]!'
							/>
						</button>
					</Tooltip>

					<Tooltip label='Delete note'>
						<button
							type='button'
							className={`${iconBtn} mx-6 text-[#dc3545] ${dayjs(date).isValid() ? '' : 'hidden'}`}
							aria-label='Delete note'
							onClick={() => id && openConfirmDelete(id)}
						>
							<FontAwesomeIcon
								icon={faTrashCan}
								size='lg'
								widthAuto
								className='max-[400px]:text-[21px]!'
							/>
						</button>
					</Tooltip>
				</div>
			</div>
		</div>
	);
}

export default NoteCard;
