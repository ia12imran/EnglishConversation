import { registerRootComponent } from 'expo';

import './src/lib/webSetup';
import App from './App';

// registerRootComponent calls AppRegistry.registerComponent('main', () => App)
// and sets up the Expo environment for the web runtime.
registerRootComponent(App);
