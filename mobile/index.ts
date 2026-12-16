import { registerRootComponent } from 'expo';
import { Platform } from 'react-native';
import { registerWidgetTaskHandler } from 'react-native-android-widget';
import App from './src/App';
import { widgetTaskHandler } from './src/widgets/taskHandler';

registerRootComponent(App);
// Homescreen-Widgets (README, Abschnitt 15): Android ruft diesen Task auch ohne geöffnete App auf.
if (Platform.OS === 'android') registerWidgetTaskHandler(widgetTaskHandler);
