import { renderHook } from '@testing-library/react';
import useAuth from '../hooks/useAuth';

// the same form as a real token: base64url of UTF-8 text
const tokenFor = (name: string) => {
	const bytes = new TextEncoder().encode(JSON.stringify({ user: { name } }));
	const payload = btoa(String.fromCharCode(...bytes))
		.replace(/\+/g, '-')
		.replace(/\//g, '_');
	return `header.${payload.replace(/=+$/, '')}.signature`;
};

it.each(['José', 'आशा शर्मा', 'Zoë 🎉', 'Asha'])('reads the name %s from the token', (name) => {
	sessionStorage.setItem('token', tokenFor(name));
	expect(renderHook(() => useAuth()).result.current.userName).toBe(name);
});
