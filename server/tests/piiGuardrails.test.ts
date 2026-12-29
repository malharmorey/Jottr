import { redactPII, scrubLabels } from '../lib/summarize.ts';

describe('redactPII', () => {
	it('redacts email addresses', () => {
		expect(redactPII('reach me at jo.doe+work@mail.co.in today')).toBe(
			'reach me at [EMAIL ADDRESS] today'
		);
	});

	it('redacts SSNs', () => {
		expect(redactPII('ssn 123-45-6789 on file')).toBe('ssn [SSN] on file');
	});

	it.each(['4111 1111 1111 1111', '5555 5555 5555 4444'])('redacts the card number %s', (card) => {
		expect(redactPII(`paid with ${card} yesterday`)).toBe('paid with [CARD NUMBER] yesterday');
	});

	it.each([
		['555.123.4567', '[PHONE NUMBER]'],
		['josé@mail.com', '[EMAIL ADDRESS]'],
		['राम@mail.com', '[EMAIL ADDRESS]'],
		['jo@münchen.de', '[EMAIL ADDRESS]'],
		['4111.1111.1111.1111', '[CARD NUMBER]'],
		['4111\u00a01111\u00a01111\u00a01111', '[CARD NUMBER]'],
	])('redacts the other common form %s', (text, label) => {
		expect(redactPII(`it is ${text} ok`)).toBe(`it is ${label} ok`);
	});

	it.each([
		'on 2026-12-29',
		'2026-12-29 10:30 meeting',
		'2026-12-29T10:30:00Z',
		'29-12-2026 to 02-01-2027',
		'2026-12-29 2026-12-30 2026-12-31',
	])('keeps the dates in %s', (text) => {
		expect(redactPII(text)).toBe(text);
	});

	it.each([
		['2026-12-29@mail.com', '[EMAIL ADDRESS]'],
		['+91 2026-12-2999', '[PHONE NUMBER]'],
		['2026-13-45', '[PHONE NUMBER]'],
		['98765-2026-12-29', '[PHONE NUMBER]'],
	])('still hides %s, which only looks like a date', (text, label) => {
		expect(redactPII(text)).toBe(label);
	});

	it.each([
		['Room 5\n4111 1111 1111 1111', 'Room 5\n[CARD NUMBER]'],
		['CVV 123\n4111-1111-1111-1111', 'CVV 123\n[CARD NUMBER]'],
		['5\t4111 1111 1111 1111', '5\t[CARD NUMBER]'],
	])('hides a card number after another number in %j', (text, expected) => {
		expect(redactPII(text)).toBe(expected);
	});

	it('keeps the text around an email in a language without spaces', () => {
		expect(redactPII('連絡先はjo@mail.comです明日の会議')).toBe(
			'連絡先は[EMAIL ADDRESS]です明日の会議'
		);
	});

	it.each([
		'pi is 3.14159265',
		'server 192.168.100.200',
		'version 10.2.3456',
		'build 100.200.3000.1',
		'12.50\n99.10\n45.00\n78.25',
		'sum 12345678.90123452',
	])('leaves %s alone', (text) => {
		expect(redactPII(text)).toBe(text);
	});

	it('leaves a Luhn-invalid digit run alone', () => {
		expect(redactPII('tracking 4111 1111 1111 1112 shipped')).toBe(
			'tracking 4111 1111 1111 1112 shipped'
		);
	});

	it('redacts phone numbers', () => {
		expect(redactPII('call +91 98765 43210 now')).toBe('call [PHONE NUMBER] now');
	});

	it('redacts long bare digit runs as numbers, not phones', () => {
		expect(redactPII('order 987654321 confirmed')).toBe('order [NUMBER] confirmed');
	});

	it('handles multiple PII types in one note', () => {
		expect(redactPII('a@b.com or 123-45-6789')).toBe('[EMAIL ADDRESS] or [SSN]');
	});

	it('returns plain text untouched', () => {
		expect(redactPII('groceries: milk, eggs and bread')).toBe('groceries: milk, eggs and bread');
	});

	it.each([
		['Mail ..jo.b+x@mail.example.co.uk. Bye', 'Mail ..[EMAIL ADDRESS]. Bye'],
		['a@b.com,c@d.org', '[EMAIL ADDRESS],[EMAIL ADDRESS]'],
		['no mail: a@b, @home, x.y.z', 'no mail: a@b, @home, x.y.z'],
		[`${'long.'.repeat(30)}name@site.com`, '[EMAIL ADDRESS]'],
	])('finds only full email addresses in %s', (text, expected) => {
		expect(redactPII(text)).toBe(expected);
	});

	it.each([
		['a.'.repeat(50_000)],
		[`${'a.'.repeat(25_000)}@${'b'.repeat(50_000)}`],
		['1-'.repeat(50_000)],
	])('stays fast on the slowest 100,000-character text', (text) => {
		const start = performance.now();
		redactPII(text);
		expect(performance.now() - start).toBeLessThan(1000);
	});

	it('defaults to an empty string', () => {
		expect(redactPII()).toBe('');
	});
});

describe('scrubLabels', () => {
	it('rewrites redaction tokens to plain words', () => {
		expect(scrubLabels('sent to [EMAIL ADDRESS] and [PHONE NUMBER]')).toBe(
			'sent to an email address and a phone number'
		);
	});

	it('covers the card, ssn and number tokens', () => {
		expect(scrubLabels('[CARD NUMBER] [SSN] [NUMBER]')).toBe('a card number an SSN a number');
	});

	it('leaves ordinary brackets alone', () => {
		expect(scrubLabels('todo [urgent] call mom')).toBe('todo [urgent] call mom');
	});
});
