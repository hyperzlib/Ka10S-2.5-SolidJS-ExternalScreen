import { createSignal } from 'solid-js';
import StatusBar from './StatusBar';
import Clock from './Clock';
import SecondaryInfoBar from './SecondaryInfoBar';

export default function DefaultScreen(props) {
  const [date, setDate] = createSignal('Mon, Oct 1');

  const updateDate = (dateText) => {
    setDate(dateText);
  };

  const className = () => 'screen' + (props.show ? ' show' : '');

  return (
    <div id="default-screen" class={className()}>
      <StatusBar />
      <Clock onDateUpdate={updateDate} />
      <SecondaryInfoBar date={date()} />
    </div>
  );
}
