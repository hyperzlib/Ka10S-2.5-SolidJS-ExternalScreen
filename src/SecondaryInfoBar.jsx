import { createSignal, onCleanup, onMount } from 'solid-js';

export default function SecondaryInfoBar(props) {
  const [info, setInfo] = createSignal('date');
  const [missingCall, setMissingCall] = createSignal(0);
  const [showNotice, setShowNotice] = createSignal(false);
  const [unreadNotification, setUnreadNotification] = createSignal(0);

  let flipManager;

  const handleScreenchange = (evt) => {
    const detail = evt && evt.detail;
    if (flipManager && flipManager.flipOpened !== false && !(detail && detail.wakeUpExtScreen)) {
      setMissingCall(0);
      setInfo(unreadNotification() ? 'status' : 'date');
    }
  };

  const handleMissingcall = () => {
    setInfo('status');
    setMissingCall((value) => value + 1);
  };

  const handleNotificationCount = (evt) => {
    const count = evt && evt.detail && evt.detail.count ? evt.detail.count : 0;
    const hasActivity = count || missingCall();
    setUnreadNotification(count);
    setInfo(hasActivity ? 'status' : 'date');
  };

  const handleNoticePreviewEnabled = (evt) => {
    setShowNotice(!!(evt && evt.detail));
  };

  const handleEvent = (evt) => {
    const handlers = {
      screenchange: handleScreenchange,
      missingcall: handleMissingcall,
      updatenotificationcount: handleNotificationCount,
      noticepreviewenabled: handleNoticePreviewEnabled
    };
    const fn = handlers[evt.type];
    if (fn) {
      fn(evt);
    }
  };

  onMount(() => {
    if (navigator.getFlipManager) {
      navigator.getFlipManager().then((fm) => {
        flipManager = fm;
      });
    }

    window.addEventListener('screenchange', handleEvent);
    window.addEventListener('missingcall', handleEvent);
    window.addEventListener('updatenotificationcount', handleEvent);
    window.addEventListener('noticepreviewenabled', handleEvent);
  });

  onCleanup(() => {
    window.removeEventListener('screenchange', handleEvent);
    window.removeEventListener('missingcall', handleEvent);
    window.removeEventListener('updatenotificationcount', handleEvent);
    window.removeEventListener('noticepreviewenabled', handleEvent);
  });

  const isRTL = ['fa-IR', 'ar-SA', 'he-IL', 'ur-PK'].includes(navigator.language);
  const numberClassName = isRTL ? 'unread-notification-number-rtl' : 'unread-notification-number';

  const showStatus = () => showNotice() && info() === 'status';
  const dateClassName = () => 'screen-text' + (showStatus() ? ' hide' : '');
  const missedCallClass = () => 'icon-box' + (showStatus() && missingCall() > 0 ? '' : ' hide');
  const unreadClass = () => 'icon-box' + (showStatus() && unreadNotification() > 0 ? '' : ' hide');
  const missedCallDisplay = () => (missingCall() > 99 ? 99 : missingCall());
  const unreadDisplay = () => (unreadNotification() > 99 ? '...' : unreadNotification());

  return (
    <div id="secondary-info-bar">
      <div id="default-screen-date" class={dateClassName()}>
        {props.date}
      </div>
      <div id="status-icons" class="">
        <div class={missedCallClass()}>
          <span id="missing-call-icon" data-icon="phone"></span>
          <span id="missing-call-number">{missedCallDisplay()}</span>
        </div>
        <div class={unreadClass()}>
          <span id="unread-notification-number-box">
            <span id={numberClassName}>{unreadDisplay()}</span>
          </span>
          <span id="unread-notification-icon" data-icon="notification"></span>
        </div>
      </div>
    </div>
  );
}
