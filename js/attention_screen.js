/* global ExtScreen */
'use strict';

(function(exports) {

  /* ================================================================== */
  /*  AttentionScreen – notifications (calls / alerts / volume)          */
  /* ================================================================== */

  var AttentionScreen = function() {};

  AttentionScreen.prototype = {

    name: 'AttentionScreen',

    /* ---- cached DOM ------------------------------------------------- */

    _els: {},

    /* ---- state ------------------------------------------------------ */

    show:  false,
    type:  '',
    primary: '',
    secondary: '',
    incall: '',
    incallText: '',
    highVolumeAlerted: false,
    showNotice: false,

    /* volume state */
    volumeValue: 7,
    volumeMax: 10,
    volumeChannel: '',
    volumeType: '',   // 'volume', 'mute', 'vibrate'

    /* ---- timer ------------------------------------------------------ */

    _timerID: null,

    /* ---- lifecycle -------------------------------------------------- */

    start: function() {
      this._cacheDom();

      window.addEventListener('incomingcall',        this);
      window.addEventListener('notification',         this);
      window.addEventListener('volumechange',         this);
      window.addEventListener('systemattention',      this);
      window.addEventListener('incall',               this);
      window.addEventListener('highvolume',           this);
      window.addEventListener('Class0Message',        this);
      window.addEventListener('noticepreviewenabled', this);
    },

    stop: function() {
      window.removeEventListener('incomingcall',        this);
      window.removeEventListener('notification',         this);
      window.removeEventListener('volumechange',         this);
      window.removeEventListener('systemattention',      this);
      window.removeEventListener('incall',               this);
      window.removeEventListener('highvolume',           this);
      window.removeEventListener('Class0Message',        this);
      window.removeEventListener('noticepreviewenabled', this);

      if (this._timerID) {
        clearTimeout(this._timerID);
        this._timerID = null;
      }
    },

    handleEvent: function(evt) {
      var handler = this['_handle_' + evt.type];
      if (typeof handler === 'function') {
        handler.call(this, evt);
      }
    },

    _cacheDom: function() {
      var d = document;
      this._els = {
        notificationScreen: d.getElementById('notification-screen'),
        notificationIcon:   d.getElementById('notification-icon'),
        notificationPrimary:  d.getElementById('notification-primary-text'),
        notificationSecondary:d.getElementById('notification-secondary-text'),
        incallScreen:       d.getElementById('incall-screen'),
        incallIcon:         d.getElementById('incall-icon'),
        incallPrimary:      d.getElementById('incall-primary-text'),
        volumeScreen:       d.getElementById('volume'),
        volumeSlider:       d.getElementById('ext-volume-slider'),
        volumeStatus:       d.getElementById('volume-status-text'),
        volumePrimary:      d.getElementById('volume-primary-text')
      };
    },

    /* ---- show / hide helpers --------------------------------------- */

    _showScreen: function(el) {
      if (el) { el.classList.add('show'); }
    },
    _hideScreen: function(el) {
      if (el) { el.classList.remove('show'); }
    },

    /* ---- timer ----------------------------------------------------- */

    _setTimer: function(type, ms, callback) {
      var self = this;
      if (this._timerID) {
        clearTimeout(this._timerID);
        this._timerID = null;
      }
      this._timerID = setTimeout(function() {
        self.show = false;
        self.type = '';
        self._updateNotificationVisibility();
        if (typeof callback === 'function') {
          callback();
        }
      }, ms);
    },

    /* ---------------------------------------------------------------- */
    /*  Event handlers                                                  */
    /* ---------------------------------------------------------------- */

    _handle_noticepreviewenabled: function(evt) {
      this.showNotice = !!(evt && evt.detail);
    },

    /* -- system attention (alarm / CMAS alert) ---------------------- */

    _handle_systemattention: function(evt) {
      if (!evt || !evt.detail) return;
      var match = /app:\/\/([\d\w-]+)\./.exec(evt.detail.manifestURL);
      if (!match) return;
      var app = match[1];

      if (app === 'clock') {
        if (evt.detail.type === 'launch') {
          var is12h = !!(typeof navigator !== 'undefined' && navigator.mozHour12);
          var now = new Date();
          var l10nReady = exports.hasMozL10n();
          if (l10nReady) {
            var dtf = new navigator.mozL10n.DateTimeFormat();
            var timePart = dtf.localeFormat(now, is12h ? '%I:%M' : '%H:%M');
            var ampm = is12h ? (' ' + dtf.localeFormat(now, '%p')) : '';
            this._showAlert(ExtScreen.TYPE.ALARM, timePart + ampm);
          } else {
            this._showAlert(ExtScreen.TYPE.ALARM, now.toLocaleTimeString());
          }
        } else if (evt.detail.type === 'close') {
          this._hideAlert(ExtScreen.TYPE.ALARM);
        }
      } else if (app === 'network-alerts') {
        if (evt.detail.type === 'launch') {
          var text = exports.hasMozL10n()
            ? navigator.mozL10n.get('ext-new-cmas')
            : 'Emergency Alert';
          this._showAlert(ExtScreen.TYPE.ALERT, text);
        } else if (evt.detail.type === 'close') {
          this._hideAlert(ExtScreen.TYPE.ALERT);
        }
      }
    },

    /* -- incoming call ---------------------------------------------- */

    _handle_incomingcall: function(evt) {
      if (!evt || !evt.detail) return;
      var detail = evt.detail;
      if (detail.alert) {
        var name = detail.name || detail.number || 'Unknown';
        this._showAlert(ExtScreen.TYPE.INCOMING_CALL, name);
      } else {
        this._hideAlert(ExtScreen.TYPE.INCOMING_CALL);
        window.dispatchEvent(new CustomEvent('missingcall'));
      }
    },

    /* -- in-call status --------------------------------------------- */

    _handle_incall: function(evt) {
      if (!evt || !evt.detail) return;
      var detail = evt.detail;
      var self = this;

      if (detail.connected) {
        var checkIce = exports.hasMozSettings()
          ? navigator.mozSettings.createLock().get('accessibilitymode.ice_calling')
          : Promise.resolve({});

        checkIce.then(function(result) {
          var isIce = result && result['accessibilitymode.ice_calling'];
          var type = isIce ? ExtScreen.TYPE.ICE_CALL : ExtScreen.TYPE.IN_CALL;
          self.incallText = detail.name || detail.number ||
            (exports.hasMozL10n()
              ? navigator.mozL10n.get('qtn_els_alert_in_call')
              : 'In Call');
          self.incall = type;
          self._updateIncallVisibility();
        });
      } else {
        this.incall = '';
        this._updateIncallVisibility();
      }
    },

    /* -- high volume warning (once per session) --------------------- */

    _handle_highvolume: function(evt) {
      if (this.highVolumeAlerted) return;
      if (!evt || !evt.detail) return;
      this.highVolumeAlerted = true;
      var map = ExtScreen.NOTIFICATION_MAP['high-volume'];
      var text = exports.hasMozL10n()
        ? navigator.mozL10n.get(map.l10n)
        : 'High Volume';
      this._showAlert(map.type, text);
      this._setTimer(map.type, ExtScreen.TIMEOUT.HIGH_VOLUME);
    },

    /* -- general notification (bluetooth / sms / email / calendar / others) */

    _handle_notification: function(evt) {
      if (!evt || !evt.detail) return;
      var key;

      if (evt.detail.type === 'bluetooth') {
        key = 'bluetooth';
      } else {
        var match = /app:\/\/([\d\w]+)\./.exec(evt.detail.manifestURL);
        key = match ? match[1] : null;
        if (!key || !ExtScreen.NOTIFICATION_MAP[key]) {
          key = 'others';
        }
      }

      var map = ExtScreen.NOTIFICATION_MAP[key];
      if (!map) return;

      var text = exports.hasMozL10n()
        ? navigator.mozL10n.get(map.l10n)
        : 'Notification';

      if (this.showNotice) {
        this._showAlert(map.type, text);
      }

      this._setTimer(map.type, ExtScreen.TIMEOUT.NOTIFICATION, function() {
        window.dispatchEvent(new CustomEvent('unreadnotification'));
      });
    },

    /* -- Class0 message (flash SMS) --------------------------------- */

    _handle_Class0Message: function(evt) {
      if (!evt || !evt.detail) return;
      var map = ExtScreen.NOTIFICATION_MAP.sms;
      var text = exports.hasMozL10n()
        ? navigator.mozL10n.get(map.l10n)
        : 'New message';
      this._showAlert(map.type, text);
      this._setTimer(map.type, ExtScreen.TIMEOUT.NOTIFICATION);
    },

    /* -- volume change ---------------------------------------------- */

    _handle_volumechange: function(evt) {
      if (!evt || !evt.detail) return;
      var detail  = evt.detail;
      var value   = detail.volume;
      var max     = detail.max;
      var channel = detail.channel || 'notification';

      // Determine type for icon
      var type;
      if (value > 0) {
        type = ExtScreen.TYPE.VOLUME;
      } else if (value === 0 && channel === 'notification') {
        type = ExtScreen.TYPE.VIBRATE;
      } else {
        type = ExtScreen.TYPE.SILENT;
      }

      var channelL10n = exports.hasMozL10n()
        ? navigator.mozL10n.get('ext-volume-' + channel)
        : channel;

      var typeL10n = exports.hasMozL10n()
        ? navigator.mozL10n.get(type === ExtScreen.TYPE.SILENT ? 'silent' : type)
        : type;

      this.volumeValue   = value;
      this.volumeMax     = max;
      this.volumeChannel = channelL10n;
      this.volumeType    = type;

      this._showVolume(typeL10n);

      this._setTimer(type, ExtScreen.TIMEOUT.VOLUME);
    },

    /* ---------------------------------------------------------------- */
    /*  Render helpers                                                  */
    /* ---------------------------------------------------------------- */

    _showAlert: function(type, primaryText, secondaryText) {
      this.show    = true;
      this.type    = type;
      this.primary = primaryText || '';
      this.secondary = secondaryText || '';
      this._updateNotificationVisibility();
    },

    _hideAlert: function(type) {
      if (this.type === type) {
        this.show = false;
        this.type = '';
        this._updateNotificationVisibility();
      }
    },

    _updateNotificationVisibility: function() {
      var ns = this._els.notificationScreen;
      if (!ns) return;

      if (this.show) {
        ns.className = 'screen ' + this.type + ' show';
        var icon = this._els.notificationIcon;
        if (icon) {
          icon.setAttribute('data-icon', this.type);
        }
        var p = this._els.notificationPrimary;
        if (p) {
          p.textContent = this.primary;
        }
        var s = this._els.notificationSecondary;
        if (s) {
          s.textContent = this.secondary;
        }
      } else {
        ns.className = 'screen ' + (this.type || '');
      }
    },

    _updateIncallVisibility: function() {
      var el = this._els.incallScreen;
      if (!el) return;

      if (this.incall === ExtScreen.TYPE.IN_CALL ||
          this.incall === ExtScreen.TYPE.ICE_CALL) {
        el.className = 'screen ' + this.incall + ' show';
        var icon = this._els.incallIcon;
        if (icon) {
          icon.setAttribute('data-icon', this.incall);
        }
        var p = this._els.incallPrimary;
        if (p) {
          p.textContent = this.incallText;
        }
      } else {
        el.className = 'screen';
      }
    },

    /* -- volume overlay --------------------------------------------- */

    _showVolume: function(primaryText) {
      var vs = this._els.volumeScreen;
      if (!vs) return;

      vs.className = 'screen volume show';

      // gaia-slider
      var slider = this._els.volumeSlider;
      if (slider) {
        if (typeof slider.setRange === 'function') {
          slider.setRange(0, this.volumeMax);
        }
        if ('value' in slider) {
          slider.value = this.volumeValue;
        }
        if ('noborder' in slider) {
          slider.noborder = 'true';
        }
      }

      var status = this._els.volumeStatus;
      if (status) {
        status.textContent = this.volumeValue + '/' + this.volumeMax;
      }

      var primary = this._els.volumePrimary;
      if (primary) {
        primary.textContent = this.volumeChannel || primaryText || '';
      }
    }

  }; // end AttentionScreen prototype

  exports.AttentionScreen = AttentionScreen;

}(window.ExtScreen = window.ExtScreen || {}));
