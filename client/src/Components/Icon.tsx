import type { IconDefinition } from '@fortawesome/free-solid-svg-icons';

type IconProps = { icon: IconDefinition; className?: string };

const Icon = ({ icon, className = '' }: IconProps) => {
	const [width, height, , , path] = icon.icon;
	return (
		<svg
			className={`icon ${className}`}
			viewBox={`0 0 ${width} ${height}`}
			fill='currentColor'
			aria-hidden='true'
		>
			<path d={String(path)} />
		</svg>
	);
};

export default Icon;
