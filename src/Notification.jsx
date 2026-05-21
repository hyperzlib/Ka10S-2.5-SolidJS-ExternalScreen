export default function Notification(props) {
  const className = () => 'screen ' + props.type + (props.show ? ' show' : '');

  return (
    <div id="notification-screen" class={className()}>
      <div id="notification-icon" data-icon={props.type}></div>
      <div id="notification-primary-text">{props.primary}</div>
      <div id="notification-secondary-text">{props.secondary}</div>
    </div>
  );
}
