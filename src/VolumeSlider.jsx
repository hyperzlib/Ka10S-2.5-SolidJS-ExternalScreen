import { createEffect, createMemo } from 'solid-js';

export default function VolumeSlider(props) {
  let slider;

  const clampedValue = createMemo(() => {
    let v = props.value;
    if (v > props.max) {
      v = props.max;
    }
    if (v < 0) {
      v = 0;
    }
    return v;
  });

  createEffect(() => {
    const max = props.max;
    const value = props.value;
    if (!slider) {
      return;
    }
    if (slider.max !== max) {
      slider.setRange(0, max);
    }
    slider.value = clampedValue();
    slider.noborder = 'true';
  });

  const className = () => 'screen volume' + (props.show ? ' show' : '');
  const display = () => clampedValue() + '/' + props.max;

  return (
    <div id="volume" class={className()}>
      <gaia-slider ref={(el) => { slider = el; }} />
      <div id="volume-status-text" class="volume-text">{display()}</div>
      <div id="volume-primary-text" class="volume-text">{props.channel}</div>
    </div>
  );
}
