/* global ExtScreen */
'use strict';

(function(exports) {

  /* ================================================================== */
  /*  ExternalScreen – main controller & power / event state machine     */
  /*  Replaces the React <ExternalScreen timeout={10000}> component.     */
  /* ================================================================== */

  var ExternalScreen = function() {};

  ExternalScreen.prototype = {

    name: 'ExternalScreen',

    /* ---- internal state (mirrors old React state) ------------------- */

    _state: {
      screen:  'default',
      isOn:    false,
      lidOpen: true
    },

    /* ---- child modules ---------------------------------------------- */

    _defaultScreen:    null,
    _attentionScreen:  null,

    /* ---- timers ----------------------------------------------------- */

    _dimTimerId: null,
    _offTimerId: null,

    /* ---- BroadcastChannel ------------------------------------------- */

    _channel: null,

    /* ---- configuration (passed as React prop) ----------------------- */

    timeout: 10000,

    /* ================================================================ */
    /*  Lifecycle                                                       */
    /* ================================================================ */

    start: function() {
      // Wire up child modules
      this._defaultScreen   = new exports.DefaultScreen();
      this._attentionScreen = new exports.AttentionScreen();

      this._defaultScreen.onDateUpdate = this._onDateUpdate.bind(this);

      this._defaultScreen.start();
      this._attentionScreen.start();

      // Global event stream
      this._setupMessageChannel();

      window.addEventListener('logohidden',     this);
      window.addEventListener('screenchange',   this);
      window.addEventListener('notification',   this);
      window.addEventListener('volumechange',   this);

      exports.debug('[ExternalScreen] started');
    },

    stop: function() {
      window.removeEventListener('logohidden',     this);
      window.removeEventListener('screenchange',   this);
      window.removeEventListener('notification',   this);
      window.removeEventListener('volumechange',   this);

      if (this._dimTimerId) { clearTimeout(this._dimTimerId); }
      if (this._offTimerId) { clearTimeout(this._offTimerId); }

      if (this._defaultScreen)   { this._defaultScreen.stop(); }
      if (this._attentionScreen) { this._attentionScreen.stop(); }

      if (this._channel) {
        try { this._channel.close(); } catch(e) {}
        this._channel = null;
      }
    },

    handleEvent: function(evt) {
      var handler = this['_handle_' + evt.type];
      if (typeof handler === 'function') {
        handler.call(this, evt);
      }
    },

    /* ================================================================ */
    /*  BroadcastChannel (cross-tab / cross-context)                    */
    /* ================================================================ */

    _setupMessageChannel: function() {
      if (!exports.hasBroadcastChannel()) return;
      if (this._channel) return;

      try {
        this._channel = new BroadcastChannel('ExternalScreen');
        this._channel.postMessage({ type: 'init' });

        var self = this;
        this._channel.onmessage = function(msg) {
          if (msg && msg.data && msg.data.type) {
            var customEvt = new CustomEvent(msg.data.type, {
              detail: msg.data.detail
            });
            window.dispatchEvent(customEvt);
          }
        };
      } catch (e) {
        exports.debug('[ExternalScreen] BroadcastChannel failed:', e);
      }
    },

    /* ================================================================ */
    /*  Event handlers                                                  */
    /* ================================================================ */

    _handle_logohidden: function() {
      this._state.screen = 'default';
      this._showDefaultScreen();
      this._setDimTimeout();
    },

    _handle_screenchange: function(evt) {
      var detail = evt && evt.detail;
      if (!detail) return;

      // Wake-up request from main screen
      if (detail.wakeUpExtScreen) {
        this._turnOn(false);
        return;
      }

      if (detail.screenEnabled) {
        // Main screen turned ON → ext screen off
        this._state.lidOpen = true;
        this._turnOff(false);
      } else if (detail.screenOffBy === 'flip') {
        // Flip closed → ext screen on
        this._state.lidOpen = false;
        this._turnOn(false);
      }
    },

    _handle_volumechange: function() {
      if (!this._state.lidOpen) {
        this._turnOn(true);
      }
    },

    _handle_notification: function() {
      if (!this._state.lidOpen) {
        this._turnOn(false);
      }
    },

    /* ================================================================ */
    /*  Screen visibility                                               */
    /* ================================================================ */

    _showDefaultScreen: function() {
      var el = document.getElementById('default-screen');
      if (el) { el.classList.add('show'); }
    },

    _hideDefaultScreen: function() {
      var el = document.getElementById('default-screen');
      if (el) { el.classList.remove('show'); }
    },

    /* ================================================================ */
    /*  Power management (navigator.mozPower)                           */
    /* ================================================================ */

    /**
     * Turn the external screen ON.
     * @param {boolean} full – if true, set brightness to 1; otherwise just enable.
     */
    _turnOn: function(full) {
      if (!this._state.isOn) {
        if (full && exports.hasMozPower()) {
          try { navigator.mozPower.extScreenEnabled = true; } catch(e) {}
        }
        this._state.isOn = true;
      }

      if (full && exports.hasMozPower()) {
        try { navigator.mozPower.extScreenBrightness = 1; } catch(e) {}
      }

      this._setDimTimeout();
    },

    /**
     * Turn the external screen OFF.
     * @param {boolean} fade – if true, set brightness to 0 and disable.
     */
    _turnOff: function(fade) {
      if (this._dimTimerId) {
        clearTimeout(this._dimTimerId);
        this._dimTimerId = null;
      }
      if (this._offTimerId) {
        clearTimeout(this._offTimerId);
        this._offTimerId = null;
      }

      if (this._state.isOn) {
        if (fade && exports.hasMozPower()) {
          try { navigator.mozPower.extScreenBrightness = 0; } catch(e) {}
          try { navigator.mozPower.extScreenEnabled = false; } catch(e) {}
        }
        this._state.isOn = false;
      }
    },

    /* ================================================================ */
    /*  Timeout chain                                                   */
    /* ================================================================ */

    /**
     * After `timeout` ms, dim the screen (brightness 0.2),
     * then start the off timer.  If the attention screen is still
     * showing while the lid is closed, re-arm the dim timer instead.
     */
    _setDimTimeout: function() {
      var self = this;
      if (this._dimTimerId) {
        clearTimeout(this._dimTimerId);
        this._dimTimerId = null;
      }

      this._dimTimerId = setTimeout(function() {
        if (!self._state.lidOpen && self._attentionScreen &&
            self._attentionScreen.show) {
          // Attention screen is active – do not dim yet; re-arm.
          return self._setDimTimeout();
        }

        if (exports.hasMozPower()) {
          try { navigator.mozPower.extScreenBrightness = 0.2; } catch(e) {}
        }

        self._setOffTimeout();
      }, this.timeout);
    },

    /**
     * After an additional `timeout` ms, turn the screen off.
     */
    _setOffTimeout: function() {
      var self = this;
      if (this._offTimerId) {
        clearTimeout(this._offTimerId);
        this._offTimerId = null;
      }

      this._offTimerId = setTimeout(function() {
        self._turnOff(true);
        self._offTimerId = null;
      }, this.timeout);
    },

    /* ================================================================ */
    /*  Date callback (from DefaultScreen → may be used by shell)       */
    /* ================================================================ */

    _onDateUpdate: function(dateText) {
      // Reserved for future use – currently no-op matching the
      // original React SecondaryInfoBar date prop.
    }

  }; // end ExternalScreen prototype

  exports.ExternalScreen = ExternalScreen;

}(window.ExtScreen = window.ExtScreen || {}));
