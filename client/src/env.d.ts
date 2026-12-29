/// <reference types="vite/client" />

interface ViteTypeOptions {
	// a wrong name after import.meta.env is an error
	strictImportMetaEnv: unknown;
}

interface ImportMetaEnv {
	readonly VITE_HOST: string;
	readonly VITE_POSTHOG_HOST?: string;
	readonly VITE_POSTHOG_TOKEN?: string;
}
