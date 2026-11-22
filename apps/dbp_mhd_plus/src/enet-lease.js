'use strict';
/* Offline-only ENET connection lease for idle discovery/diagnostic sessions.
 * This must NEVER be used to time-limit an ECU programming operation.
 * The caller supplies monotonic time; no network access or ECU requests.
 */
function createLease(ttlMs) {
  if (!Number.isSafeInteger(ttlMs) || ttlMs < 100 || ttlMs > 60000)
    throw RangeError('lease duration must be 100..60000 ms');
  let owner=null,expiresAt=0;
  function check(now) {
    if (!Number.isSafeInteger(now) || now < 0) throw RangeError('invalid monotonic timestamp');
    if (owner!==null && now>=expiresAt) {owner=null;expiresAt=0;}
  }
  function snapshot(now) {
    check(now);
    return Object.freeze({active:owner!==null,remainingMs:owner===null?0:expiresAt-now,
      ecuConnected:false,flashingAvailable:false});
  }
  return Object.freeze({
    acquire:function(id,now) {
      check(now);
      if (typeof id!=='string'||!/^[A-Za-z0-9_-]{1,64}$/.test(id))
        throw TypeError('invalid session id');
      if (owner!==null) throw Error('session already leased');
      if (!Number.isSafeInteger(now+ttlMs)) throw RangeError('lease overflow');
      owner=id;expiresAt=now+ttlMs;
      return snapshot(now);
    },
    renew:function(id,now) {
      check(now);
      if (owner===null||owner!==id) throw Error('session lease expired or not owned');
      if (!Number.isSafeInteger(now+ttlMs)) throw RangeError('lease overflow');
      expiresAt=now+ttlMs;
      return snapshot(now);
    },
    release:function(id,now) {
      check(now);
      if (owner===null||owner!==id) throw Error('session lease not owned');
      owner=null;expiresAt=0;
      return snapshot(now);
    },
    snapshot:snapshot
  });
}
module.exports={createLease:createLease};
