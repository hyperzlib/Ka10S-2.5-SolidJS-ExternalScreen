/* global ExtScreen */
'use strict';

(function(exports) {

  /**
   * Debug logging stub – no-op in production.
   * Set ExtScreen.DEBUG = true to enable console output.
   */
  exports.debug = function() {
    if (exports.DEBUG) {
      console.log.apply(console, arguments);
    }
  };

  /* ------------------------------------------------------------------ */
  /*  Capability guards                                                  */
  /* ------------------------------------------------------------------ */

  exports.hasMozPower = function() {
    return !!(typeof navigator !== 'undefined' && navigator.mozPower);
  };

  exports.hasBroadcastChannel = function() {
    return typeof BroadcastChannel !== 'undefined';
  };

  exports.hasFlipManager = function() {
    return !!(typeof navigator !== 'undefined' && navigator.getFlipManager);
  };

  exports.hasMozMobileConnections = function() {
    return !!(typeof navigator !== 'undefined' &&
              navigator.mozMobileConnections &&
              navigator.mozMobileConnections.length);
  };

  exports.hasMozL10n = function() {
    return !!(typeof navigator !== 'undefined' && navigator.mozL10n);
  };

  exports.hasMozSettings = function() {
    return !!(typeof navigator !== 'undefined' && navigator.mozSettings);
  };

}(window.ExtScreen = window.ExtScreen || {}));
