import { StrictMode } from 'react';
import ReactDOM from 'react-dom/client';
import { config } from '@fortawesome/fontawesome-svg-core';
import './StyleSheets/index.css';
import App from './App';

// index.css already loads the icon styles
config.autoAddCss = false;

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
	<StrictMode>
		<App />
	</StrictMode>
);
