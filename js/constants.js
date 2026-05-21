/* global ExtScreen */
'use strict';

(function(exports) {

  /**
   * Notification / reminder screen type identifiers.
   * Must match the CSS class names applied to .screen elements.
   */
  exports.TYPE = {
    INCOMING_CALL: 'call-incoming',
    ALERT:        'alert',
    ALARM:        'alarm',
    BLUETOOTH:    'bluetooth',
    CALENDAR:     'calendar',
    MAIL:         'email',
    MESSAGE:      'messages',
    LOW_BATTERY:  'low-battery',
    SILENT:       'mute',
    VIBRATE:      'vibrate',
    IN_CALL:      'in-call',
    ICE_CALL:     'ice-call',
    HIGH_VOLUME:  'high-volume',
    OTHERS:       'notification-32px',
    VOLUME:       'volume'
  };

  /**
   * Map a short app / event name to a notification type and its
   * localisation key for the primary text.
   */
  exports.NOTIFICATION_MAP = {
    bluetooth:    { type: exports.TYPE.BLUETOOTH,   l10n: 'ext-bluetooth-req' },
    sms:          { type: exports.TYPE.MESSAGE,     l10n: 'ext-new-message' },
    email:        { type: exports.TYPE.MAIL,        l10n: 'ext-new-mail' },
    calendar:     { type: exports.TYPE.CALENDAR,    l10n: 'ext-calendar-event' },
    'in-call':    { type: exports.TYPE.IN_CALL,     l10n: 'qtn_els_alert_in_call' },
    'high-volume':{ type: exports.TYPE.HIGH_VOLUME, l10n: 'qtn_els_alert_high_vol' },
    others:       { type: exports.TYPE.OTHERS,      l10n: 'ext-new-notification' }
  };

  /**
   * Timers (milliseconds) for auto-dimming / auto-off /
   * notification hiding, matching the original React implementation.
   */
  exports.TIMEOUT = {
    DIM:          10000,
    OFF:          10000,
    NOTIFICATION: 3000,
    VOLUME:       2000,
    HIGH_VOLUME:  2000
  };

}(window.ExtScreen = window.ExtScreen || {}));
