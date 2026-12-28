import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import useNoteModalStore from '../stores/noteModalStore';
import useAiSummaryStore from '../stores/aiSummaryStore';
import useConfirmDeleteStore from '../stores/confirmDeleteStore';
import usePendingDeleteStore from '../stores/pendingDeleteStore';
import useAlertStore from '../stores/alertStore';
import {
	FakeAnimation,
	FakeIntersectionObserver,
	FakeMediaQueryList,
	FakeResizeObserver,
} from './fakeBrowser';

window.matchMedia = (query) => new FakeMediaQueryList(query);
window.scrollTo = () => {};
Element.prototype.scrollIntoView = () => {};
// @formkit/auto-animate calls the Web Animations API, which jsdom lacks.
Element.prototype.animate = () => new FakeAnimation();
Element.prototype.hasPointerCapture = () => false;
Element.prototype.setPointerCapture = () => {};
Element.prototype.releasePointerCapture = () => {};

globalThis.ResizeObserver = FakeResizeObserver;
globalThis.IntersectionObserver = FakeIntersectionObserver;

afterEach(() => {
	cleanup();
	sessionStorage.clear();
	FakeIntersectionObserver.all = [];
	vi.restoreAllMocks();
	// reset every Zustand store so open modals / pending deletes don't leak
	useNoteModalStore.setState(useNoteModalStore.getInitialState(), true);
	useAiSummaryStore.setState(useAiSummaryStore.getInitialState(), true);
	useConfirmDeleteStore.setState(useConfirmDeleteStore.getInitialState(), true);
	usePendingDeleteStore.setState(usePendingDeleteStore.getInitialState(), true);
	useAlertStore.setState(useAlertStore.getInitialState(), true);
});
