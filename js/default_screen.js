/* global ExtScreen, AirplaneModeHelper */
'use strict';

(function(exports) {

  /* ================================================================== */
  /*  DefaultScreen – clock, date, status-bar and secondary info bar     */
  /* ================================================================== */

  var DefaultScreen = function() {};

  DefaultScreen.prototype = {

    name: 'DefaultScreen',

    /* ---- cached DOM references ------------------------------------ */

    _els: {},

    /* ---- internal state ------------------------------------------- */

    _timer: null,
    _dateText: '',
    _missingCall: 0,
    _unreadNotification: 0,
    _showNotice: false,
    _flipManager: null,

    /* ---- lifecycle ------------------------------------------------- */

    start: function() {
      this._cacheDom();
      this._startStatusBar();
      this._startClock();
      this._listenSecondary();
      this._listenWallpaper();

      window.addEventListener('screenchange', this);
      exports.debug('[DefaultScreen] started');
    },

    stop: function() {
      if (this._timer) {
        clearInterval(this._timer);
        this._timer = null;
      }

      window.removeEventListener('screenchange', this);

      var bat = this._battery();
      if (bat) {
        bat.removeEventListener('chargingchange', this);
        bat.removeEventListener('levelchange', this);
        bat.removeEventListener('statuschange', this);
      }

      var mc = this._mobileConnection();
      if (mc) {
        mc.removeEventListener('voicechange', this._onVoiceChangeBound);
      }

      window.removeEventListener('audiochange', this);
      window.removeEventListener('missingcall', this);
      window.removeEventListener('updatenotificationcount', this);
      window.removeEventListener('noticepreviewenabled', this);
      window.removeEventListener('wallpaperchange', this);
    },

    /* ---- event delegation (airplane_mode style) -------------------- */

    handleEvent: function(evt) {
      var handler = this['_handle_' + evt.type];
      if (typeof handler === 'function') {
        handler.call(this, evt);
      }
    },

    /* ---- DOM cache ------------------------------------------------- */

    _cacheDom: function() {
      var d = document;
      this._els = {
        defaultScreen:     d.getElementById('default-screen'),
        timeContainer:     d.getElementById('default-screen-time-container'),
        ampm:              d.getElementById('default-screen-ampm'),
        time:              d.getElementById('default-screen-time'),
        date:              d.getElementById('default-screen-date'),
        statusIcons:       d.getElementById('status-icons'),
        missedCallIcon:    d.getElementById('missing-call-icon'),
        missedCallBox:     d.getElementById('missing-call-box'),
        missedCallNumber:  d.getElementById('missing-call-number'),
        unreadBox:         d.getElementById('unread-notification-box'),
        unreadNumber:      d.getElementById('unread-notification-number'),
        unreadNumberBox:   d.getElementById('unread-notification-number-box'),
        audioPlay:         d.getElementById('audio-play'),
        batteryInfo:       d.getElementById('battery-info'),
        batteryLevel:      d.querySelector('.battery-icon-level'),
        batteryBase:       d.querySelector('.battery-icon-base'),
        carrierInfo:       d.getElementById('carrier-info')
      };
    },

    /* ================================================================ */
    /*  Status bar                                                      */
    /* ================================================================ */

    _startStatusBar: function() {
      this._updateBatteryInfo();
      this._updateCarrierName();

      var bat = this._battery();
      if (bat) {
        bat.addEventListener('chargingchange', this);
        bat.addEventListener('levelchange', this);
        bat.addEventListener('statuschange', this);
      }

      var mc = this._mobileConnection();
      if (mc) {
        this._onVoiceChangeBound = this._updateCarrierName.bind(this);
        mc.addEventListener('voicechange', this._onVoiceChangeBound);
      }

      // Audio play indicator
      window.addEventListener('audiochange', this);

      // Airplane mode (may update carrier display)
      if (typeof AirplaneModeHelper !== 'undefined') {
        AirplaneModeHelper.addEventListener('statechange',
          this._onAPMChange.bind(this));
      }
    },

    _battery: function() {
      return (typeof navigator !== 'undefined' && navigator.battery) || null;
    },

    _mobileConnection: function() {
      if (exports.hasMozMobileConnections()) {
        return navigator.mozMobileConnections[0];
      }
      return null;
    },

    /* -- battery ----------------------------------------------------- */

    _updateBatteryInfo: function() {
      var bat = this._battery();
      if (!bat) return;

      var level = Math.ceil((100 * bat.level - 5) / 10);
      var charging = bat.charging;

      var levelEl = this._els.batteryLevel;
      var baseEl  = this._els.batteryBase;

      if (!levelEl || !baseEl) return;

      // level icon
      var levelIcon = level > 0 ? 'battery-' + level : '';
      levelEl.setAttribute('data-level', level);
      levelEl.setAttribute('data-icon', levelIcon);
      levelEl.setAttribute('data-charging', String(charging));

      // base icon
      var baseIcon =
        (bat.level === 1 && charging) ? 'battery-plugged-ac' :
        charging ? 'battery-charging' : 'battery-0';
      baseEl.setAttribute('data-icon', baseIcon);
    },

    _handle_chargingchange: function() { this._updateBatteryInfo(); },
    _handle_levelchange:    function() { this._updateBatteryInfo(); },
    _handle_statuschange:   function() { this._updateBatteryInfo(); },

    /* -- carrier ----------------------------------------------------- */

    _updateCarrierName: function() {
      var mc = this._mobileConnection();
      if (!mc || !mc.voice) return;

      var network = mc.voice.network;
      var state   = mc.voice.state;
      var el      = this._els.carrierInfo;

      if (el && state === 'registered' && network) {
        el.textContent = network.shortName || network.longName || '';
      }
    },

    /* -- audio play -------------------------------------------------- */

    _handle_audiochange: function(evt) {
      var el = this._els.audioPlay;
      if (!el) return;
      if (evt && evt.detail && evt.detail.active) {
        el.classList.remove('hidden');
      } else {
        el.classList.add('hidden');
      }
    },

    /* -- airplane mode ----------------------------------------------- */

    _onAPMChange: function(status) {
      // In the original React implementation this is a no-op, but
      // carrier info will be re-fetched via voicechange anyway.
      exports.debug('[DefaultScreen] APM changed:', status);
    },

    /* ================================================================ */
    /*  Clock                                                           */
    /* ================================================================ */

    _startClock: function() {
      this._refreshClock();

      window.addEventListener('moztimechange', this);
      window.addEventListener('timeformatchange', this);

      var self = this;
      var now = new Date();
      var seconds = now.getSeconds();
      // Align refresh to top of next minute
      setTimeout(function() {
        self._refreshClock();
        self._timer = setInterval(function() {
          self._refreshClock();
        }, 60000);
      }, (60 - seconds) * 1000);
    },

    _refreshClock: function() {
      if (!exports.hasMozL10n()) {
        // Fallback – raw JS Date
        this._renderClockNative();
        return;
      }

      var self = this;
      navigator.mozL10n.ready(function() {
        var now = new Date();
        var dtf = new navigator.mozL10n.DateTimeFormat();
        var is12h = !!(typeof navigator !== 'undefined' && navigator.mozHour12);

        var ampmFmt = '%p';
        var timeFmt = is12h ? '%I%M' : '%H%M';
        var dateFmt = navigator.language &&
                      navigator.language.indexOf('zh') === 0
                      ? '%-m\u6708%e\u65e5 %a'
                      : '%a, %b %e';

        var ampm = is12h ? dtf.localeFormat(now, ampmFmt) : '';
        var timeStr = ('0' + dtf.localeFormat(now, timeFmt)).slice(-4);
        var dateStr = dtf.localeFormat(now, dateFmt);

        if (self._els.ampm) {
          self._els.ampm.textContent = ampm;
        }
        self._renderTimeDigits(timeStr);

        if (dateStr !== self._dateText && self._els.date) {
          self._dateText = dateStr;
          self._els.date.textContent = dateStr;
          // Notify parent
          if (typeof self.onDateUpdate === 'function') {
            self.onDateUpdate(dateStr);
          }
        }
      });
    },

    _renderTimeDigits: function(timeStr) {
      var digits = timeStr.split('');
      var container = this._els.time;
      if (!container) return;

      // The expected DOM inside #default-screen-time:
      // box0  box1  clock-colon  box2  box3
      var boxes = container.querySelectorAll('.clock-icon-box');
      for (var i = 0; i < boxes.length && i < digits.length; i++) {
        boxes[i].setAttribute('data-icon', 'numeric_' + digits[i] + '_bold');
      }
    },

    _renderClockNative: function() {
      // Fallback when mozL10n is not available
      var now = new Date();
      var hh = ('0' + now.getHours()).slice(-2);
      var mm = ('0' + now.getMinutes()).slice(-2);
      var timeStr = hh + mm;
      this._renderTimeDigits(timeStr);

      var dateStr = now.toDateString();
      if (dateStr !== this._dateText && this._els.date) {
        this._dateText = dateStr;
        this._els.date.textContent = dateStr;
        if (typeof this.onDateUpdate === 'function') {
          this.onDateUpdate(dateStr);
        }
      }
      if (this._els.ampm) {
        this._els.ampm.textContent = '';
      }
    },

    _handle_moztimechange: function() {
      this._refreshClock();
    },
    _handle_timeformatchange: function() {
      this._refreshClock();
    },

    /* ================================================================ */
    /*  Secondary info bar (missed calls / notifications)               */
    /* ================================================================ */

    _listenSecondary: function() {
      window.addEventListener('missingcall', this);
      window.addEventListener('updatenotificationcount', this);
      window.addEventListener('noticepreviewenabled', this);

      if (exports.hasFlipManager()) {
        var self = this;
        navigator.getFlipManager().then(function(fm) {
          self._flipManager = fm;
        });
      }
    },

    _isRTL: function() {
      var lang = (typeof navigator !== 'undefined' && navigator.language) || '';
      return ['fa-IR', 'ar-SA', 'he-IL', 'ur-PK'].indexOf(lang) !== -1;
    },

    _handle_screenchange: function(evt) {
      // original also refreshes clock
      this._refreshClock();

      if (this._flipManager && this._flipManager.flipOpened === false &&
          !(evt && evt.detail && evt.detail.wakeUpExtScreen)) {
        return; // flip closed – keep current state
      }

      this._missingCall = 0;
      this._updateSecondaryDisplay();
    },

    _handle_missingcall: function() {
      this._missingCall++;
      this._updateSecondaryDisplay();
    },

    _handle_updatenotificationcount: function(evt) {
      this._unreadNotification = (evt && evt.detail && evt.detail.count) || 0;
      this._updateSecondaryDisplay();
    },

    _handle_noticepreviewenabled: function(evt) {
      this._showNotice = !!(evt && evt.detail);
      this._updateSecondaryDisplay();
    },

    _updateSecondaryDisplay: function() {
      var hasActivity = (this._missingCall > 0 || this._unreadNotification > 0);

      // Date visibility
      var dateEl = this._els.date;
      if (dateEl) {
        if (this._showNotice && hasActivity) {
          dateEl.className = 'screen-text hide';
        } else {
          dateEl.className = 'screen-text';
        }
      }

      // Missed call
      var mcBox = this._els.missedCallBox;
      if (mcBox) {
        mcBox.className = 'icon-box' +
          (this._showNotice && this._missingCall > 0 ? '' : ' hide');
      }
      var mcNum = this._els.missedCallNumber;
      if (mcNum) {
        mcNum.textContent = this._missingCall > 99 ? '99' : String(this._missingCall);
      }

      // Unread notifications
      var uBox = this._els.unreadBox;
      if (uBox) {
        uBox.className = 'icon-box' +
          (this._showNotice && this._unreadNotification > 0 ? '' : ' hide');
      }

      var uNum = this._els.unreadNumber;
      if (uNum) {
        uNum.textContent = this._unreadNotification > 99
          ? '...' : String(this._unreadNotification);
      }

      // RTL handling
      var uNumBox = this._els.unreadNumberBox;
      if (uNumBox) {
        uNumBox.className = this._isRTL()
          ? 'unread-notification-number-rtl'
          : 'unread-notification-number';
      }
    },

    /* ---- wallpaper ------------------------------------------------- */

    _listenWallpaper: function() {
      window.addEventListener('wallpaperchange', this);
    },

    _handle_wallpaperchange: function(evt) {
      if (evt && evt.detail && evt.detail.url && this._els.defaultScreen) {
        this._els.defaultScreen.style.backgroundImage =
          'url(' + evt.detail.url + ')';
      }
    }

  }; // end DefaultScreen prototype

  exports.DefaultScreen = DefaultScreen;

}(window.ExtScreen = window.ExtScreen || {}));
