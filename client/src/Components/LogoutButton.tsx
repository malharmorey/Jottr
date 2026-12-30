type LogoutButtonProps = { onLogout: () => void };

// Stands in when the file of the user menu does not load
const LogoutButton = ({ onLogout }: LogoutButtonProps) => (
	<button
		type='button'
		className='cursor-pointer border-none bg-transparent px-0 py-2 font-secondary text-[1.05rem] font-medium text-white nav:px-3'
		onClick={onLogout}
	>
		Logout
	</button>
);

export default LogoutButton;
