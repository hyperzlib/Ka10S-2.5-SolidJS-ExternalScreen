import { createEffect, createSignal, For, onCleanup, onMount } from 'solid-js';
import Notification from './Notification';
import VolumeSlider from './VolumeSlider';

const TYPE = {
  INCOMING_CALL: 'call-incoming',
  ALERT: 'alert',
  ALARM: 'alarm',
  BLUETOOTH: 'bluetooth',
  CALENDAR: 'calendar',
  MAIL: 'email',
  MESSAGE: 'messages',
  LOW_BATTERY: 'low-battery',
  SILENT: 'mute',
  VIBRATE: 'vibrate',
  IN_CALL: 'in-call',
  ICE_CALL: 'ice-call',
  HIGH_VOLUME: 'high-volume',
  OTHERS: 'notification-32px'
};

const NOTIFICATION_MAP = {
  bluetooth: { type: TYPE.BLUETOOTH, l10n: 'ext-bluetooth-req' },
  sms: { type: TYPE.MESSAGE, l10n: 'ext-new-message' },
  email: { type: TYPE.MAIL, l10n: 'ext-new-mail' },
  calendar: { type: TYPE.CALENDAR, l10n: 'ext-calendar-event' },
  'in-call': { type: TYPE.IN_CALL, l10n: 'qtn_els_alert_in_call' },
  'high-volume': { type: TYPE.HIGH_VOLUME, l10n: 'qtn_els_alert_high_vol' },
  others: { type: TYPE.OTHERS, l10n: 'ext-new-notification' }
};

export default function AttentionScreen(props) {
  const [incall, setIncall] = createSignal('');
  const [show, setShow] = createSignal(false);
  const [type, setType] = createSignal('volume');
  const [primary, setPrimary] = createSignal('Mute');
  const [value, setValue] = createSignal(7);
  const [max, setMax] = createSignal(10);
  const [showNotice, setShowNotice] = createSignal(false);
  const [channel, setChannel] = createSignal('notification');

  let timerId = null;
  let incallText = '';
  let highVolumeAlerted = false;

  createEffect(() => {
    if (typeof props.onShowState === 'function') {
      props.onShowState(show());
    }
  });

  const timeout = (nextType, ms, callback) => {
    if (timerId) {
      window.clearTimeout(timerId);
      timerId = null;
    }
    timerId = window.setTimeout(() => {
      setShow(false);
      setType(nextType);
      if (typeof callback === 'function') {
        callback();
      }
    }, ms);
  };

  const handleNoticepreviewenabled = (evt) => {
    setShowNotice(!!(evt && evt.detail));
  };

  const handleSystemattention = (evt) => {
    const detail = evt && evt.detail;
    if (!detail) {
      return;
    }

    const match = /app:\/\/([\d\w-]+)\./.exec(detail.manifestURL);
    if (!match) {
      return;
    }
    const app = match[1];

    if (app === 'clock') {
      if (detail.type === 'launch') {
        const is12h = !!(typeof navigator !== 'undefined' && navigator.mozHour12);
        const now = new Date();
        let text;
        if (navigator.mozL10n) {
          const dtf = new navigator.mozL10n.DateTimeFormat();
          const timePart = dtf.localeFormat(now, is12h ? '%I:%M' : '%H:%M');
          const ampm = is12h ? ' ' + dtf.localeFormat(now, '%p') : '';
          text = timePart + ampm;
        } else {
          text = now.toLocaleTimeString();
        }
        setShow(true);
        setType(TYPE.ALARM);
        setPrimary(text);
      } else if (detail.type === 'close') {
        setShow(false);
        setType(TYPE.ALARM);
      }
    } else if (app === 'network-alerts') {
      if (detail.type === 'launch') {
        const text = navigator.mozL10n ? navigator.mozL10n.get('ext-new-cmas') : 'Emergency Alert';
        setShow(true);
        setType(TYPE.ALERT);
        setPrimary(text);
      } else if (detail.type === 'close') {
        setShow(false);
        setType(TYPE.ALERT);
      }
    }
  };

  const handleHighvolume = (evt) => {
    if (highVolumeAlerted || !evt || !evt.detail) {
      return;
    }

    const item = NOTIFICATION_MAP['high-volume'];
    const text = navigator.mozL10n ? navigator.mozL10n.get(item.l10n) : item.l10n;
    setShow(true);
    setType(item.type);
    setPrimary(text);
    highVolumeAlerted = true;
    timeout(item.type, 2000);
  };

  const handleIncall = (evt) => {
    const detail = evt && evt.detail;
    if (!detail) {
      return;
    }

    if (detail.connected) {
      const promise = navigator.mozSettings
        ? navigator.mozSettings.createLock().get('accessibilitymode.ice_calling')
        : Promise.resolve({});

      promise.then((result) => {
        const isIce = result && result['accessibilitymode.ice_calling'];
        const nextType = isIce ? TYPE.ICE_CALL : TYPE.IN_CALL;
        incallText = detail.name || detail.number || (navigator.mozL10n ? navigator.mozL10n.get('qtn_els_alert_in_call') : 'In Call');
        setIncall(nextType);
        setPrimary(incallText);
      });
    } else {
      setIncall('');
    }
  };

  const handleIncomingcall = (evt) => {
    const detail = evt && evt.detail;
    if (!detail) {
      return;
    }

    if (detail.alert) {
      const name = detail.name || detail.number || 'Unknown';
      setShow(true);
      setType(TYPE.INCOMING_CALL);
      setPrimary(name);
    } else {
      setShow(false);
      setType(TYPE.INCOMING_CALL);
      window.dispatchEvent(new CustomEvent('missingcall'));
    }
  };

  const handleNotification = (evt) => {
    const detail = evt && evt.detail;
    if (!detail) {
      return;
    }

    let key;
    if (detail.type && detail.type === 'bluetooth') {
      key = detail.type;
    } else {
      const match = /app:\/\/([\d\w]+)\./.exec(detail.manifestURL);
      key = match && match[1] ? match[1] : null;
      if (!key || !NOTIFICATION_MAP[key]) {
        key = 'others';
      }
    }

    const item = NOTIFICATION_MAP[key];
    const text = navigator.mozL10n ? navigator.mozL10n.get(item.l10n) : item.l10n;

    if (showNotice()) {
      setShow(true);
      setType(item.type);
      setPrimary(text);
    }

    timeout(item.type, 3000, () => {
      window.dispatchEvent(new CustomEvent('unreadnotification'));
    });
  };

  const handleClass0Message = (evt) => {
    if (!evt || !evt.detail) {
      return;
    }
    const item = NOTIFICATION_MAP.sms;
    const text = navigator.mozL10n ? navigator.mozL10n.get(item.l10n) : item.l10n;

    setShow(true);
    setType(item.type);
    setPrimary(text);
    timeout(item.type, 3000);
  };

  const handleVolumechange = (evt) => {
    const detail = evt && evt.detail;
    if (!detail) {
      return;
    }

    const vol = detail.volume;
    const nextMax = detail.max;

    let nextType = 'volume';
    if (vol > 0) {
      nextType = 'volume';
    } else if (vol === 0 && detail.channel === 'notification') {
      nextType = TYPE.VIBRATE;
    } else {
      nextType = TYPE.SILENT;
    }

    const channelKey = 'ext-volume-' + detail.channel;
    const channelName = navigator.mozL10n ? navigator.mozL10n.get(channelKey) : channelKey;

    const primaryKey = nextType === 'mute' ? 'silent' : nextType;
    const text = navigator.mozL10n ? navigator.mozL10n.get(primaryKey) : primaryKey;

    setShow(true);
    setType(nextType);
    setPrimary(text);
    setValue(vol);
    setMax(nextMax);
    setChannel(channelName);

    timeout(nextType, 2000);
  };

  const handleEvent = (evt) => {
    const handlers = {
      noticepreviewenabled: handleNoticepreviewenabled,
      systemattention: handleSystemattention,
      highvolume: handleHighvolume,
      incall: handleIncall,
      incomingcall: handleIncomingcall,
      notification: handleNotification,
      Class0Message: handleClass0Message,
      volumechange: handleVolumechange
    };
    const fn = handlers[evt.type];
    if (fn) {
      fn(evt);
    }
  };

  onMount(() => {
    window.addEventListener('incomingcall', handleEvent);
    window.addEventListener('notification', handleEvent);
    window.addEventListener('volumechange', handleEvent);
    window.addEventListener('systemattention', handleEvent);
    window.addEventListener('incall', handleEvent);
    window.addEventListener('highvolume', handleEvent);
    window.addEventListener('Class0Message', handleEvent);
    window.addEventListener('noticepreviewenabled', handleEvent);
  });

  onCleanup(() => {
    window.removeEventListener('incomingcall', handleEvent);
    window.removeEventListener('notification', handleEvent);
    window.removeEventListener('volumechange', handleEvent);
    window.removeEventListener('systemattention', handleEvent);
    window.removeEventListener('incall', handleEvent);
    window.removeEventListener('highvolume', handleEvent);
    window.removeEventListener('Class0Message', handleEvent);
    window.removeEventListener('noticepreviewenabled', handleEvent);

    if (timerId) {
      window.clearTimeout(timerId);
      timerId = null;
    }
  });

  return (
    <div>
      <Notification
        type={incall()}
        show={incall() === TYPE.ICE_CALL || incall() === TYPE.IN_CALL}
        primary={incallText}
      />
      <For each={Object.keys(TYPE)}>
        {(key) =>
          <Notification
            type={TYPE[key]}
            show={show() && type() === TYPE[key]}
            primary={primary()}
          />
        }
      </For>
      <VolumeSlider
        show={show() && type() === 'volume'}
        value={value()}
        max={max()}
        channel={channel()}
      />
    </div>
  );
}
