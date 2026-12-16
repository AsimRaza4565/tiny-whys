/**
 * schedule_config.js - Publish slot configuration for Tiny Whys.
 */

const PUBLISH_HOUR_UTC = 17; // 17:00 UTC = 10:00 PM PKT = 12:00 PM US Eastern
const PUBLISH_MINUTE_UTC = 0;
const PUBLISH_LABEL = '10:00 PM PKT';

/** Next publish slot that is at least minMinutesAhead away. */
function getNextPublishSlotISO(minMinutesAhead = 45, now = new Date()) {
  const slot = new Date(Date.UTC(
    now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), PUBLISH_HOUR_UTC, PUBLISH_MINUTE_UTC
  ));
  if (slot.getTime() <= now.getTime() + minMinutesAhead * 60000) slot.setUTCDate(slot.getUTCDate() + 1);
  return slot.toISOString();
}

module.exports = { PUBLISH_HOUR_UTC, PUBLISH_MINUTE_UTC, PUBLISH_LABEL, getNextPublishSlotISO };
