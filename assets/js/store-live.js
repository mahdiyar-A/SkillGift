/* LiveStore: the signed-in app's data layer, backed by Supabase.
   Writes that touch other people's rows (accept / undo / complete a match)
   go through database functions that check ownership on the server. */
(function () {
  'use strict';

  const mapGift = r => ({ id: r.id, userId: r.user_id || null, giverName: r.giver_name, age: r.age, category: r.category, description: r.description, minutes: r.minutes, status: r.status, createdAt: r.created_at });
  const mapRequest = r => ({ id: r.id, userId: r.user_id || null, requesterName: r.requester_name, isNonprofit: !!r.is_nonprofit, category: r.category, description: r.description, minutes: r.minutes, status: r.status, createdAt: r.created_at });
  const mapMatch = r => ({ id: r.id, giftId: r.gift_id, requestId: r.request_id, giverId: r.giver_id || null, requesterId: r.requester_id || null, score: r.score, reason: r.reason, status: r.status || 'accepted', createdAt: r.created_at });
  const mapThanks = r => ({ id: r.id, matchId: r.match_id, giverId: r.giver_id || null, requesterId: r.requester_id || null, giverName: r.giver_name, requesterName: r.requester_name, isNonprofit: !!r.is_nonprofit, skill: r.skill, note: r.note, minutes: r.minutes, createdAt: r.created_at });
  const mapProfile = (p, user) => ({
    id: user.id,
    email: user.email,
    name: (p && p.display_name) || (user.user_metadata && user.user_metadata.display_name) || (user.email || 'Member').split('@')[0],
    age: p ? p.age : null,
    role: (p && p.role) || 'volunteer',
    orgName: (p && p.org_name) || '',
    isNonprofit: !!(p && p.is_nonprofit),
    hasProfileRow: !!p
  });

  function must(res) {
    if (res.error) throw new Error(SG.friendlyError(res.error));
    return res.data;
  }

  function createLiveStore(client, user) {
    const listeners = new Set();
    let channel = null;
    let refetchTimer = null;

    const store = {
      mode: 'live',
      me: mapProfile(null, user),
      data: { gifts: [], requests: [], matches: [], thanks: [] },
      status: 'connecting', // connecting | live | error
      lastError: null,

      onChange(cb) { listeners.add(cb); return () => listeners.delete(cb); },
      emit() { listeners.forEach(cb => { try { cb(store); } catch (e) { console.error(e); } }); },

      async loadProfile() {
        const p = must(await client.from('profiles').select('*').eq('id', user.id).maybeSingle());
        store.me = mapProfile(p, user);
        return store.me;
      },

      async refresh() {
        try {
          const [g, r, m, t] = await Promise.all([
            client.from('gifts').select('*').order('created_at', { ascending: false }),
            client.from('requests').select('*').order('created_at', { ascending: false }),
            client.from('matches').select('*').order('created_at', { ascending: false }),
            client.from('thanks').select('*').order('created_at', { ascending: false })
          ]);
          store.data = {
            gifts: must(g).map(mapGift),
            requests: must(r).map(mapRequest),
            matches: must(m).map(mapMatch),
            thanks: must(t).map(mapThanks)
          };
          store.status = 'live';
          store.lastError = null;
        } catch (e) {
          store.status = 'error';
          store.lastError = e.message;
        }
        store.emit();
      },

      scheduleRefresh() {
        clearTimeout(refetchTimer);
        refetchTimer = setTimeout(() => store.refresh(), 250);
      },

      subscribe() {
        if (channel) client.removeChannel(channel);
        channel = client.channel('skillgift-live');
        ['gifts', 'requests', 'matches', 'thanks'].forEach(table => {
          channel.on('postgres_changes', { event: '*', schema: 'public', table }, () => store.scheduleRefresh());
        });
        channel.subscribe();
      },

      async init() {
        await store.loadProfile();
        await store.refresh();
        store.subscribe();
      },

      // ---- profile ----
      async saveProfile({ name, age, role, orgName, isNonprofit }) {
        const row = { id: user.id, display_name: name, age, role, org_name: orgName || null, is_nonprofit: !!isNonprofit };
        must(await client.from('profiles').upsert(row).select().single());
        await store.loadProfile();
        store.emit();
      },

      // ---- writes ----
      async addGift({ category, description, minutes }) {
        // Owner, name and age are stamped by the database from your profile.
        const row = must(await client.from('gifts').insert([{ giver_name: store.me.name, age: store.me.age || 13, category, description, minutes }]).select().single());
        await store.refresh();
        return mapGift(row);
      },
      async addRequest({ requesterName, isNonprofit, category, description, minutes }) {
        const row = must(await client.from('requests').insert([{ requester_name: requesterName, is_nonprofit: isNonprofit, category, description, minutes }]).select().single());
        await store.refresh();
        return mapRequest(row);
      },
      async deleteGift(id) {
        const rows = must(await client.from('gifts').delete().eq('id', id).select());
        if (!rows || !rows.length) throw new Error('Only gifts you posted that are still available can be removed.');
        await store.refresh();
      },
      async deleteRequest(id) {
        const rows = must(await client.from('requests').delete().eq('id', id).select());
        if (!rows || !rows.length) throw new Error('Only requests you posted that are still open can be removed.');
        await store.refresh();
      },
      async acceptMatch(requestId, giftId, score, reason) {
        const row = must(await client.rpc('accept_match', { p_request: requestId, p_gift: giftId, p_score: score, p_reason: reason }));
        await store.refresh();
        return mapMatch(Array.isArray(row) ? row[0] : row);
      },
      async undoMatch(matchId) {
        must(await client.rpc('undo_match', { p_match: matchId }));
        await store.refresh();
      },
      async completeMatch(matchId, note) {
        const row = must(await client.rpc('complete_match', { p_match: matchId, p_note: note }));
        await store.refresh();
        return mapThanks(Array.isArray(row) ? row[0] : row);
      },

      // ---- permissions (mirrors the database rules) ----
      canManageRequest(req) { return !req.userId || req.userId === store.me.id; },
      canManageMatch(match) { return match.requesterId === store.me.id; },
      isMine(row) { return row.userId === store.me.id; },

      async signOut() {
        try { if (channel) await client.removeChannel(channel); } catch (e) {}
        await client.auth.signOut();
      }
    };
    return store;
  }

  window.SGLive = { createLiveStore };
})();
