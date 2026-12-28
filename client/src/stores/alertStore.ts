import { create } from 'zustand';

export type Alert =
	| { message: string; type: 'success' | 'danger'; onUndo?: undefined; onClose?: undefined }
	| { message: string; type: 'warning'; onUndo: () => void; onClose: () => void };

type AlertState = {
	alert: Alert | null;
	showAlert: (message: string, type: 'success' | 'danger') => void;
	showUndoAlert: (message: string, onUndo: () => void, onClose: () => void) => void;
	dismissAlert: () => void;
};

let dismissTimer: ReturnType<typeof setTimeout> | undefined;

const useAlertStore = create<AlertState>()((set) => ({
	alert: null,
	showAlert: (message, type) => {
		clearTimeout(dismissTimer);
		set({ alert: { message, type } });
		dismissTimer = setTimeout(() => set({ alert: null }), 1800);
	},

	showUndoAlert: (message, onUndo, onClose) => {
		clearTimeout(dismissTimer);
		set({ alert: { message, type: 'warning', onUndo, onClose } });
	},

	dismissAlert: () => {
		clearTimeout(dismissTimer);
		set({ alert: null });
	},
}));

export default useAlertStore;
