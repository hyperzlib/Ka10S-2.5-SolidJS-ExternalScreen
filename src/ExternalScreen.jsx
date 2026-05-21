import { createSignal, onCleanup, onMount } from 'solid-js';
import DefaultScreen from './DefaultScreen';
import AttentionScreen from './AttentionScreen';

export default function ExternalScreen(props) {
  const [screen, setScreen] = createSignal('default');
  const [isOn, setIsOn] = createSignal(false);
  const [lidOpen, setLidOpen] = createSignal(true);
  const [attentionShowing, setAttentionShowing] = createSignal(false);

  let timerId = null;
  let channel = null;

  const setupMessageChannel = () => {
    if (!('BroadcastChannel' in window) || channel) {
      return;
    }

    try {
      channel = new BroadcastChannel('ExternalScreen');
      channel.postMessage({ type: 'init' });
      channel.onmessage = (msg) => {
        if (msg && msg.data && msg.data.type) {
          const customEvt = new CustomEvent(msg.data.type, {
            detail: msg.data.detail
          });
          window.dispatchEvent(customEvt);
        }
      };
    } catch (e) {
      // noop
    }
  };

  const setOffTimeout = () => {
    timerId = window.setTimeout(() => {
      turnOff(true);
      timerId = null;
    }, props.timeout);
  };

  const setDimTimeout = () => {
    if (timerId) {
      window.clearTimeout(timerId);
      timerId = null;
    }

    timerId = window.setTimeout(() => {
      if (!lidOpen() && attentionShowing()) {
        setDimTimeout();
        return;
      }

      if (navigator.mozPower) {
        try {
          navigator.mozPower.extScreenBrightness = 0.2;
        } catch (e) {
          // noop
        }
      }

      setOffTimeout();
    }, props.timeout);
  };

  const turnOn = (full) => {
    if (!isOn()) {
      if (full && navigator.mozPower) {
        try {
          navigator.mozPower.extScreenEnabled = true;
        } catch (e) {
          // noop
        }
      }
      setIsOn(true);
    }

    if (full && navigator.mozPower) {
      try {
        navigator.mozPower.extScreenBrightness = 1;
      } catch (e) {
        // noop
      }
    }

    setDimTimeout();
  };

  const turnOff = (fade) => {
    if (timerId) {
      window.clearTimeout(timerId);
      timerId = null;
    }

    if (isOn()) {
      if (fade && navigator.mozPower) {
        try {
          navigator.mozPower.extScreenBrightness = 0;
        } catch (e) {
          // noop
        }
        try {
          navigator.mozPower.extScreenEnabled = false;
        } catch (e) {
          // noop
        }
      }
      setIsOn(false);
    }
  };

  const handleVolumechange = () => {
    if (!lidOpen()) {
      turnOn(true);
    }
  };

  const handleNotification = () => {
    if (!lidOpen()) {
      turnOn(false);
    }
  };

  const handleLogohidden = () => {
    setScreen('default');
    setDimTimeout();
  };

  const handleScreenchange = (evt) => {
    const detail = evt && evt.detail;
    if (!detail) {
      return;
    }

    if (detail.wakeUpExtScreen) {
      turnOn(false);
      return;
    }

    if (detail.screenEnabled) {
      setLidOpen(true);
      turnOff(false);
    } else if (detail.screenOffBy === 'flip') {
      setLidOpen(false);
      turnOn(false);
    }
  };

  const handleEvent = (evt) => {
    const handlers = {
      volumechange: handleVolumechange,
      notification: handleNotification,
      logohidden: handleLogohidden,
      screenchange: handleScreenchange
    };
    const fn = handlers[evt.type];
    if (fn) {
      fn(evt);
    }
  };

  onMount(() => {
    setupMessageChannel();
    window.addEventListener('logohidden', handleEvent);
    window.addEventListener('screenchange', handleEvent);
    window.addEventListener('notification', handleEvent);
    window.addEventListener('volumechange', handleEvent);
  });

  onCleanup(() => {
    window.removeEventListener('logohidden', handleEvent);
    window.removeEventListener('screenchange', handleEvent);
    window.removeEventListener('notification', handleEvent);
    window.removeEventListener('volumechange', handleEvent);

    if (timerId) {
      window.clearTimeout(timerId);
      timerId = null;
    }
    if (channel) {
      try {
        channel.close();
      } catch (e) {
        // noop
      }
      channel = null;
    }
  });

  return (
    <div>
      <DefaultScreen show={screen() === 'default'} />
      <AttentionScreen onShowState={setAttentionShowing} />
    </div>
  );
}
