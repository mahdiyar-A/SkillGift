/* SkillGift live store: Supabase (Auth, Postgres with RLS, Realtime, Storage).
   Same interface as the demo store, so the same screens work for both. */
(function () {
  'use strict';

  const mapProfile = r => ({ id: r.id, userId: r.user_id, role: r.role, name: r.display_name, location: r.location || '', province: r.province || '', about: r.about || '', skills: r.skills || [], avatarUrl: r.avatar_url || '', createdAt: r.created_at });
  const mapOpp = r => ({ id: r.id, orgId: r.org_id, title: r.title, description: r.description, skills: r.skills || [], location: r.location, province: r.province || '', startsAt: r.starts_at, hours: Number(r.hours), spots: r.spots, status: r.status, createdAt: r.created_at });
  const mapApp = r => ({ id: r.id, opportunityId: r.opportunity_id, volunteerId: r.volunteer_id, kind: r.kind, status: r.status, createdAt: r.created_at });
  const mapRev = r => ({ id: r.id, opportunityId: r.opportunity_id, fromId: r.from_id, toId: r.to_id, rating: r.rating, difficulty: r.difficulty, skillMatch: r.skill_match, comment: r.comment, createdAt: r.created_at });
  const mapCom = r => ({ id: r.id, opportunityId: r.opportunity_id, authorId: r.author_id, body: r.body, createdAt: r.created_at });

  function createLiveStore(client, user) {
    let db = { profiles: [], opportunities: [], applications: [], reviews: [], comments: [] };
    const subs = new Set();
    const emit = () => subs.forEach(cb => cb());
    const check = res => { if (res.error) throw res.error; return res.data; };
    let timer = null;
    // One sign-in can own a volunteer profile and an organization profile. This is the one in use.
    const ACTIVE_KEY = 'sg_app_profile_' + user.id;
    let activeId = null;
    try { activeId = localStorage.getItem(ACTIVE_KEY); } catch (e) {}
    const mine = () => db.profiles.filter(p => (p.userId || p.id) === user.id).sort((a, b) => (a.role === 'volunteer' ? -1 : 1));
    const pid = () => { const m = store.me; if (!m) throw new Error('Your profile is still loading.'); return m.id; };

    async function refresh() {
      const [p, o, a, r, c] = await Promise.all([
        client.from('profiles').select('*'),
        client.from('opportunities').select('*').order('starts_at', { ascending: true }),
        client.from('applications').select('*'),
        client.from('reviews').select('*').order('created_at', { ascending: false }),
        client.from('comments').select('*').order('created_at', { ascending: true })
      ]);
      db = {
        profiles: check(p).map(mapProfile),
        opportunities: check(o).map(mapOpp),
        applications: check(a).map(mapApp),
        reviews: check(r).map(mapRev),
        comments: check(c).map(mapCom)
      };
      store.status = 'live';
      emit();
    }
    const soon = () => { clearTimeout(timer); timer = setTimeout(() => refresh().catch(() => {}), 250); };
    async function after(promise) { const out = check(await promise); await refresh(); return out; }

    const store = {
      mode: 'live',
      status: 'loading',
      get userId() { return store.me ? store.me.id : null; },
      get me() { const list = mine(); return list.find(p => p.id === activeId) || list[0] || null; },
      get myProfiles() { return mine(); },
      switchProfile(id) {
        if (!mine().some(p => p.id === id)) return;
        activeId = id; try { localStorage.setItem(ACTIVE_KEY, id); } catch (e) {}
        emit();
      },
      async addProfile(role, name, location, province) {
        const have = mine().find(p => p.role === role);
        if (have) { store.switchProfile(have.id); return have; }
        const base = store.me;
        const rows = await after(client.from('profiles').insert({ user_id: user.id, role, display_name: (name || (base && base.name) || 'My profile').slice(0, 60), location: location != null ? location : (base ? base.location : ''), province: province != null ? province : (base ? base.province || '' : '') }).select());
        store.switchProfile(rows[0].id);
        return store.me;
      },
      data: () => db,
      subscribe(cb) { subs.add(cb); return () => subs.delete(cb); },
      async init() {
        try { await refresh(); }
        catch (e) { store.status = 'error'; store.error = e; emit(); return; }
        if (!store.me) {
          // Profile row missing (e.g. account made before the database setup): create it.
          const m = user.user_metadata || {};
          await client.from('profiles').upsert({ id: user.id, user_id: user.id, display_name: m.display_name || (user.email || 'me').split('@')[0], role: m.role === 'organization' ? 'organization' : 'volunteer', location: m.location || '', province: m.province || '' });
          await refresh();
        }
        client.channel('skillgift-v2')
          .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, soon)
          .on('postgres_changes', { event: '*', schema: 'public', table: 'opportunities' }, soon)
          .on('postgres_changes', { event: '*', schema: 'public', table: 'applications' }, soon)
          .on('postgres_changes', { event: '*', schema: 'public', table: 'reviews' }, soon)
          .on('postgres_changes', { event: '*', schema: 'public', table: 'comments' }, soon)
          .subscribe();
      },
      refresh,

      async saveProfile(patch) {
        const row = {};
        if ('name' in patch) row.display_name = patch.name;
        if ('location' in patch) row.location = patch.location;
        if ('province' in patch) row.province = patch.province;
        if ('about' in patch) row.about = patch.about;
        if ('skills' in patch) row.skills = patch.skills;
        if ('avatarUrl' in patch) row.avatar_url = patch.avatarUrl;
        const res = await client.from('profiles').update(row).eq('id', pid()).select();
        if (res.error && /province/i.test(res.error.message || '') && 'province' in row) { delete row.province; return after(client.from('profiles').update(row).eq('id', pid()).select()); }
        return after(Promise.resolve(res));
      },
      async uploadAvatar(file) {
        const dataUrl = await SG.resizeImage(file, 256);
        const blob = await (await fetch(dataUrl)).blob();
        const path = `${user.id}/avatar-${Date.now()}.jpg`;
        check(await client.storage.from('avatars').upload(path, blob, { contentType: 'image/jpeg', upsert: true }));
        const url = client.storage.from('avatars').getPublicUrl(path).data.publicUrl;
        await store.saveProfile({ avatarUrl: url });
        return url;
      },
      async createOpportunity(o) {
        const row = { org_id: pid(), title: o.title, description: o.description, skills: o.skills, location: o.location, province: o.province || '', starts_at: o.startsAt, hours: o.hours, spots: o.spots };
        const res = await client.from('opportunities').insert(row).select();
        // Database not upgraded yet (no province column): save without it.
        if (res.error && /province/i.test(res.error.message || '')) { delete row.province; return after(client.from('opportunities').insert(row).select()); }
        return after(Promise.resolve(res));
      },
      async deleteOpportunity(id) {
        const rows = await after(client.from('opportunities').delete().eq('id', id).select());
        if (!rows || !rows.length) throw new Error('Could not delete this opportunity.');
      },
      apply(oid) { return after(client.from('applications').insert({ opportunity_id: oid, volunteer_id: pid(), kind: 'applied' }).select()); },
      invite(oid, vid) { return after(client.from('applications').insert({ opportunity_id: oid, volunteer_id: vid, kind: 'invited' }).select()); },
      withdraw(aid) { return after(client.from('applications').delete().eq('id', aid).select()); },
      respond(aid, accept) { return after(client.rpc('respond_application', { p_app: aid, p_accept: !!accept })); },
      complete(oid) { return after(client.rpc('complete_opportunity', { p_opp: oid })); },
      review(r) {
        return after(client.from('reviews').insert({ opportunity_id: r.opportunityId, from_id: pid(), to_id: r.toId, rating: r.rating, difficulty: r.difficulty || null, skill_match: r.skillMatch || null, comment: r.comment || '' }).select());
      },
      comment(oid, body) { return after(client.from('comments').insert({ opportunity_id: oid, author_id: pid(), body }).select()); },
      deleteComment(cid) { return after(client.from('comments').delete().eq('id', cid).select()); },
      async signOut() { try { await client.removeAllChannels(); } catch (e) {} await client.auth.signOut(); }
    };
    return store;
  }

  window.SGLive = { createLiveStore };
})();
