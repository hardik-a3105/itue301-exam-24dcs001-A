const parcelEvents = require('../events/parcelEvents');

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Simulates sending an SMS (takes ~2 seconds). Runs in the background: the API has
// already responded with 201 by the time "[NOTIFY] done" is printed.
async function handleParcelBooked({ trackingId, destinationCity, email }) {
  try {
    console.log(`[NOTIFY] start ${new Date().toISOString()} - tracking=${trackingId} city=${destinationCity} to=${email}`);
    await delay(2000);
    console.log(`[NOTIFY] done  ${new Date().toISOString()} - SMS/email sent for ${trackingId}`);
  } catch (err) {
    // Never let a notification failure crash the server.
    console.error(`[NOTIFY] failed for ${trackingId}:`, err);
  }
}

if (parcelEvents.listenerCount('parcel-booked') === 0) {
  parcelEvents.on('parcel-booked', handleParcelBooked);
}

module.exports = { handleParcelBooked };
