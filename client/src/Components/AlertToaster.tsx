import { useState } from 'react';
import useAlertStore from '../stores/alertStore';
import { faRotateLeft, faXmark } from '@fortawesome/free-solid-svg-icons';
import Icon from './Icon';

const toastStyles = {
	success: 'bg-success-bg border-success-border text-success-text',
	danger: 'bg-danger-bg border-danger-border text-danger-text',
	warning: 'bg-warning-bg border-warning-border text-warning-text',
};

const AlertToaster = () => {
	const alert = useAlertStore((state) => state.alert);
	const dismissAlert = useAlertStore((state) => state.dismissAlert);

	const [shown, setShown] = useState(alert);
	const open = alert !== null;
	if (alert && alert !== shown) setShown(alert);

	if (!shown) return null;

	return (
		<div className='fixed left-1/2 top-[calc(3.6rem+2px)] z-99 -translate-x-1/2'>
			<div
				className={`toastAnim flex max-w-[88vw] items-center gap-3 rounded-lg border py-2 pl-4 pr-3 text-[0.9rem] shadow-lg nav:max-w-[48vw] ${
					toastStyles[shown.type] || toastStyles.success
				}`}
				data-state={open ? 'open' : 'closed'}
				role='alert'
				onAnimationEnd={() => {
					if (!open) setShown(null);
				}}
			>
				<strong>{shown.message}</strong>
				{shown.onUndo && (
					<button
						type='button'
						className='inline-flex shrink-0 items-center rounded border-none bg-warning-text px-2 py-1 text-[0.875rem] font-semibold text-warning-bg hover:opacity-90'
						onClick={shown.onUndo}
					>
						<Icon icon={faRotateLeft} className='mr-1' />
						Undo
					</button>
				)}
				<button
					type='button'
					className='shrink-0 cursor-pointer border-none bg-transparent leading-none text-current opacity-60 hover:opacity-100'
					aria-label='Close'
					onClick={shown.onClose || dismissAlert}
				>
					<Icon icon={faXmark} />
				</button>
			</div>
		</div>
	);
};

export default AlertToaster;
