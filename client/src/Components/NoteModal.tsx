import type { ChangeEvent } from 'react';
import type { NoteFields } from '../api/notes';
import useAuth from '../hooks/useAuth';
import { notesQuery } from '../hooks/notesQuery';
import { useAddNote } from '../hooks/useAddNote';
import { useEditNote } from '../hooks/useEditNote';
import { useQueryClient } from '@tanstack/react-query';
import useNoteModalStore from '../stores/noteModalStore';
import CharCounter from './CharCounter';
import Modal from './Modal';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faPlus } from '@fortawesome/free-solid-svg-icons';

const fieldClass =
	'block w-full rounded-md border border-[#ced4da] bg-white px-3 py-1.5 text-base text-[#212529] focus:border-[#86b7fe] focus:outline-none focus:ring focus:ring-[rgba(13,110,253,0.25)]';
const labelClass = 'mb-1 block font-secondary';

function NoteModal() {
	const { mutate: addNote } = useAddNote();
	const { mutate: editNote } = useEditNote();
	const queryClient = useQueryClient();
	const { token } = useAuth();

	// the full state in one piece, so that the mode also gives the type of editId
	const modal = useNoteModalStore();
	const { open, draft, openAdd, setField, close } = modal;

	const isEdit = modal.mode === 'edit';

	const onChange =
		(field: keyof NoteFields) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
			setField(field, e.target.value);

	const handleSave = () => {
		if (modal.mode === 'edit') {
			const { editId } = modal;
			const original = queryClient
				.getQueryData(notesQuery(token).queryKey)
				?.pages.flatMap((page) => page.notes)
				.find((note) => note._id === editId);
			const unchanged =
				original &&
				original.title === draft.title &&
				original.description === draft.description &&
				(original.tag ?? '') === draft.tag;
			if (!unchanged) {
				editNote({
					id: editId,
					title: draft.title,
					description: draft.description,
					tag: draft.tag,
				});
			}
		} else {
			addNote({
				title: draft.title,
				description: draft.description,
				tag: draft.tag,
			});
			window.scrollTo({ top: 0, behavior: 'auto' });
		}
		close();
	};

	return (
		<>
			<button
				type='button'
				className='fixed bottom-8 right-8 z-100 flex h-16 w-16 cursor-pointer items-center justify-center rounded-full border border-frost-border bg-frost shadow-edge text-[2rem] font-bold tracking-[-0.24px] text-white backdrop-blur-[7px] backdrop-saturate-191'
				onClick={openAdd}
				aria-label='Add a note'
			>
				<FontAwesomeIcon icon={faPlus} widthAuto />
			</button>

			<Modal
				open={open}
				onOpenChange={(o) => {
					if (!o) close();
				}}
				title={isEdit ? 'Edit Note' : 'New Note'}
				footer={
					<>
						<button type='button' className='modalBtn modalBtn-secondary' onClick={close}>
							Cancel
						</button>
						<button
							type='button'
							className='modalBtn modalBtn-primary'
							disabled={draft.title.length < 3 || draft.description.length < 5}
							onClick={handleSave}
						>
							Save
						</button>
					</>
				}
			>
				<form>
					<div className='mb-4'>
						<label htmlFor='title' className={labelClass}>
							Title:
						</label>
						<input
							type='text'
							name='title'
							className={fieldClass}
							id='title'
							onChange={onChange('title')}
							value={draft.title}
							minLength={3}
							maxLength={200}
							placeholder={'Your note title'}
							required
						/>
						<div className='text-right'>
							<CharCounter value={draft.title} max={200} />
						</div>
					</div>
					<div className='mb-4'>
						<label htmlFor='description' className={labelClass}>
							Note:
						</label>
						<textarea
							className={fieldClass}
							id='description'
							name='description'
							rows={6}
							onChange={onChange('description')}
							value={draft.description}
							minLength={5}
							maxLength={10000}
							placeholder={isEdit ? 'Type to edit your note...' : 'Type your note here....'}
							required
						></textarea>
						<div className='text-right'>
							<CharCounter value={draft.description} max={10000} />
						</div>
					</div>
					<div className='mb-4'>
						<label htmlFor='tag' className={labelClass}>
							Tags:
						</label>
						<input
							type='text'
							className={fieldClass}
							id='tag'
							name='tag'
							onChange={onChange('tag')}
							value={draft.tag}
							maxLength={60}
							placeholder={'#Personal'}
						/>
						<div className='text-right'>
							<CharCounter value={draft.tag} max={60} />
						</div>
					</div>
				</form>
			</Modal>
		</>
	);
}

export default NoteModal;
