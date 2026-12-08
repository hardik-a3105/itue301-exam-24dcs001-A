const EventEmitter = require('events');

// Custom emitter class; a single shared instance is exported (singleton via the module cache).
class ParcelEvents extends EventEmitter {}

const parcelEvents = new ParcelEvents();

// An 'error' event with no listener would crash the process; always have one.
parcelEvents.on('error', (err) => console.error('[EVENTS] Unhandled emitter error:', err));

module.exports = parcelEvents;
