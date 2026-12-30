import { useState } from 'react';
import { useNewVersion } from '../hooks/useNewVersion';
import useNoteModalStore from '../stores/noteModalStore';
import usePendingDeleteStore from '../stores/pendingDeleteStore';

const NewVersion = () => {
	const newVersion = useNewVersion();
	const [refused, setRefused] = useState<string | null>(null);
	const noteOpen = useNoteModalStore((state) => state.open);
	const undoWaits = usePendingDeleteStore((state) => state.ids.length > 0);

	// A refresh now would lose the text or the undo
	if (!newVersion || newVersion === refused || noteOpen || undoWaits) return null;

	return (
		<div
			role='status'
			className='fixed bottom-8 left-4 z-99 max-w-[calc(100vw-8rem)] rounded-lg border border-frost-border bg-frost shadow-edge p-4 font-secondary text-white backdrop-blur-[7px] backdrop-saturate-191 md:left-8'
		>
			<p>A new version of Jottr is ready.</p>
			<div className='mt-3 flex gap-2'>
				<button
					type='button'
					className='modalBtn modalBtn-primary'
					onClick={() => window.location.reload()}
				>
					Refresh
				</button>
				<button
					type='button'
					className='modalBtn modalBtn-secondary'
					onClick={() => setRefused(newVersion)}
				>
					Later
				</button>
			</div>
		</div>
	);
};

export default NewVersion;
