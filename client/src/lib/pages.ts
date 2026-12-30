type Page = { title: string; description: string };

export const pages = {
	'/': {
		title: 'Jottr | AI-powered notes',
		description: 'Take notes, and let AI summarize them on demand.',
	},
	'/about': {
		title: 'Jottr | About',
		description:
			'Jottr is a free web app for notes. Write as much as you like, and let AI turn a long note into a short summary.',
	},
	'/login': {
		title: 'Jottr | Log in',
		description: 'Log in to Jottr and open your notes on any device.',
	},
	'/signup': {
		title: 'Jottr | Sign up',
		description: 'Create a free Jottr account to write notes and get AI summaries.',
	},
} satisfies Record<string, Page>;
