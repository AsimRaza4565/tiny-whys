/**
 * schedule_config.js - One place for Tiny Whys' publish time, plus the rule that it
 * never runs while Everstoke does (both channels share one Pixabay key).
 */

const PUBLISH_HOUR_UTC = 17; // 17:00 UTC = 10:00 PM PKT = 12:00 PM US Eastern (Everstoke: 21:00 / 22:35 UTC)
const PUBLISH_MINUTE_UTC = 0;
const PUBLISH_LABEL = '10:00 PM PKT';

// Everstoke's production windows in UTC minutes, with a margin on both sides.
// Its jobs start at 01:07, 07:07, 12:15 and 13:07, and its sweeper has fired as early as 11:49.
const EVERSTOKE_WINDOWS = [
  ['00:40', '02:00'],
  ['06:40', '08:00'],
  ['11:20', '14:00']
];

const toMinutes = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

/** Returns the active Everstoke window as "HH:MM-HH:MM UTC", or null when it is safe to run. */
function everstokeWindow(now = new Date()) {
  const minutes = now.getUTCHours() * 60 + now.getUTCMinutes();
  const hit = EVERSTOKE_WINDOWS.find(([from, to]) => minutes >= toMinutes(from) && minutes < toMinutes(to));
  return hit ? `${hit[0]}-${hit[1]} UTC` : null;
}

/** Next publish slot that is at least minMinutesAhead away. */
function getNextPublishSlotISO(minMinutesAhead = 45, now = new Date()) {
  const slot = new Date(Date.UTC(
    now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), PUBLISH_HOUR_UTC, PUBLISH_MINUTE_UTC
  ));
  if (slot.getTime() <= now.getTime() + minMinutesAhead * 60000) slot.setUTCDate(slot.getUTCDate() + 1);
  return slot.toISOString();
}

module.exports = { PUBLISH_HOUR_UTC, PUBLISH_MINUTE_UTC, PUBLISH_LABEL, everstokeWindow, getNextPublishSlotISO };
