import 'core-js/stable';
import 'regenerator-runtime/runtime';
import { render } from 'solid-js/web';
import ExternalScreen from './ExternalScreen';

render(() => <ExternalScreen timeout={10000} />, document.getElementById('app'));
