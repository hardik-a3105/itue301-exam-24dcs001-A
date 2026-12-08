// "SP" + timestamp + 4 random digits, e.g. SP17337512345671234
function generateTrackingId() {
  const rand = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
  return `SP${Date.now()}${rand}`;
}

module.exports = { generateTrackingId };
