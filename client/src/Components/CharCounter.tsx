type CharCounterProps = { value: string; max: number };

const CharCounter = ({ value, max }: CharCounterProps) => {
	const color = value.length > max - 20 ? 'text-[#dc3545]' : 'text-[#f8f9fa]';
	return (
		<small className={`font-light ${color}`}>
			{value.length}/{max}
		</small>
	);
};

export default CharCounter;
