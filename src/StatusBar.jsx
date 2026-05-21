import { createSignal, onCleanup, onMount } from 'solid-js';

export default function StatusBar() {
  const [carrier, setCarrier] = createSignal('');
  const [level, setLevel] = createSignal(10);
  const [charging, setCharging] = createSignal(false);

  let battery;
  let mobileConnection;
  let audioPlayEl;

  const updateBatteryInfo = () => {
    if (!battery) {
      return;
    }

    const nextLevel = Math.ceil((100 * battery.level - 5) / 10);
    const nextCharging = battery.charging;

    if (level() !== nextLevel || charging() !== nextCharging) {
      setLevel(nextLevel);
      setCharging(nextCharging);
    }
  };

  const onVoiceChange = () => {
    if (!mobileConnection || !mobileConnection.voice) {
      return;
    }
    const network = mobileConnection.voice.network;
    const networkState = mobileConnection.voice.state;

    if (networkState === 'registered' && network) {
      setCarrier(network.shortName || network.longName || '');
    }
  };

  const onAPMChange = () => {
    // state change callback; may update carrier display
  };

  const onAudioChange = (evt) => {
    if (!evt || !evt.detail || !audioPlayEl) {
      return;
    }
    if (evt.detail.active) {
      audioPlayEl.classList.remove('hidden');
    } else {
      audioPlayEl.classList.add('hidden');
    }
  };

  const handleBatteryEvent = (evt) => {
    if (evt.type === 'chargingchange' || evt.type === 'levelchange' || evt.type === 'statuschange') {
      updateBatteryInfo();
    }
  };

  onMount(() => {
    battery = window.navigator.battery;
    mobileConnection = window.navigator.mozMobileConnections && window.navigator.mozMobileConnections[0];

    if (battery) {
      battery.addEventListener('chargingchange', handleBatteryEvent);
      battery.addEventListener('levelchange', handleBatteryEvent);
      battery.addEventListener('statuschange', handleBatteryEvent);
      updateBatteryInfo();
    }

    if (mobileConnection) {
      mobileConnection.addEventListener('voicechange', onVoiceChange);
    }

    if (typeof AirplaneModeHelper !== 'undefined') {
      AirplaneModeHelper.addEventListener('statechange', onAPMChange);
    }

    window.addEventListener('audiochange', onAudioChange);
  });

  onCleanup(() => {
    if (battery) {
      battery.removeEventListener('chargingchange', handleBatteryEvent);
      battery.removeEventListener('levelchange', handleBatteryEvent);
      battery.removeEventListener('statuschange', handleBatteryEvent);
    }

    if (mobileConnection) {
      mobileConnection.removeEventListener('voicechange', onVoiceChange);
    }

    if (typeof AirplaneModeHelper !== 'undefined') {
      AirplaneModeHelper.removeEventListener('statechange', onAPMChange);
    }

    window.removeEventListener('audiochange', onAudioChange);
  });

  const levelIcon = () => (level() > 0 ? 'battery-' + level() : '');
  const baseIcon = () => {
    if (battery && battery.level === 1 && charging()) {
      return 'battery-plugged-ac';
    }
    return charging() ? 'battery-charging' : 'battery-0';
  };

  return (
    <div id="remote-statusbar">
      <div id="carrier-info">{carrier()}</div>
      <div id="audio-play" class="hidden" ref={(el) => { audioPlayEl = el; }}>
        <span data-icon="play"></span>
      </div>
      <div id="battery-info" class="sb-icon sb-icon-battery">
        <span
          class="battery-icon-level"
          data-level={level()}
          data-icon={levelIcon()}
          data-charging={charging()}
        ></span>
        <span class="battery-icon-base" data-icon={baseIcon()}></span>
      </div>
    </div>
  );
}
