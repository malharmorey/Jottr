import { StrictMode } from 'react';
import ReactDOM from 'react-dom/client';
import { config } from '@fortawesome/fontawesome-svg-core';
import './StyleSheets/index.css';
import App from './App';

// index.css already loads the icon styles
config.autoAddCss = false;

const container = document.getElementById('root');
if (!container) throw new Error('index.html has no #root');
const root = ReactDOM.createRoot(container);
root.render(
	<StrictMode>
		<App />
	</StrictMode>
);
