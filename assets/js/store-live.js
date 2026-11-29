/* SkillGift live store: Supabase (Auth, Postgres with RLS, Realtime, Storage).
   Same interface as the demo store, so the same screens work for both. */
(function () {
  'use strict';

  const mapProfile = r => ({ id: r.id, role: r.role, name: r.display_name, location: r.location || '', about: r.about || '', skills: r.skills || [], avatarUrl: r.avatar_url || '', createdAt: r.created_at });
  const mapOpp = r => ({ id: r.id, orgId: r.org_id, title: r.title, description: r.description, skills: r.skills || [], location: r.location, startsAt: r.starts_at, hours: Number(r.hours), spots: r.spots, status: r.status, createdAt: r.created_at });
  const mapApp = r => ({ id: r.id, opportunityId: r.opportunity_id, volunteerId: r.volunteer_id, kind: r.kind, status: r.status, createdAt: r.created_at });
  const mapRev = r => ({ id: r.id, opportunityId: r.opportunity_id, fromId: r.from_id, toId: r.to_id, rating: r.rating, difficulty: r.difficulty, skillMatch: r.skill_match, comment: r.comment, createdAt: r.created_at });
  const mapCom = r => ({ id: r.id, opportunityId: r.opportunity_id, authorId: r.author_id, body: r.body, createdAt: r.created_at });

  function createLiveStore(client, user) {
    let db = { profiles: [], opportunities: [], applications: [], reviews: [], comments: [] };
    const subs = new Set();
    const emit = () => subs.forEach(cb => cb());
    const check = res => { if (res.error) throw res.error; return res.data; };
    let timer = null;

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
      userId: user.id,
      get me() { return db.profiles.find(p => p.id === user.id) || null; },
      data: () => db,
      subscribe(cb) { subs.add(cb); return () => subs.delete(cb); },
      async init() {
        try { await refresh(); }
        catch (e) { store.status = 'error'; store.error = e; emit(); return; }
        if (!store.me) {
          // Profile row missing (e.g. account made before the database setup): create it.
          const m = user.user_metadata || {};
          await client.from('profiles').upsert({ id: user.id, display_name: m.display_name || (user.email || 'me').split('@')[0], role: m.role === 'organization' ? 'organization' : 'volunteer', location: m.location || '' });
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

      saveProfile(patch) {
        const row = {};
        if ('name' in patch) row.display_name = patch.name;
        if ('location' in patch) row.location = patch.location;
        if ('about' in patch) row.about = patch.about;
        if ('skills' in patch) row.skills = patch.skills;
        if ('avatarUrl' in patch) row.avatar_url = patch.avatarUrl;
        return after(client.from('profiles').update(row).eq('id', user.id).select());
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
      createOpportunity(o) {
        return after(client.from('opportunities').insert({ org_id: user.id, title: o.title, description: o.description, skills: o.skills, location: o.location, starts_at: o.startsAt, hours: o.hours, spots: o.spots }).select());
      },
      async deleteOpportunity(id) {
        const rows = await after(client.from('opportunities').delete().eq('id', id).select());
        if (!rows || !rows.length) throw new Error('Could not delete this opportunity.');
      },
      apply(oid) { return after(client.from('applications').insert({ opportunity_id: oid, volunteer_id: user.id, kind: 'applied' }).select()); },
      invite(oid, vid) { return after(client.from('applications').insert({ opportunity_id: oid, volunteer_id: vid, kind: 'invited' }).select()); },
      withdraw(aid) { return after(client.from('applications').delete().eq('id', aid).select()); },
      respond(aid, accept) { return after(client.rpc('respond_application', { p_app: aid, p_accept: !!accept })); },
      complete(oid) { return after(client.rpc('complete_opportunity', { p_opp: oid })); },
      review(r) {
        return after(client.from('reviews').insert({ opportunity_id: r.opportunityId, from_id: user.id, to_id: r.toId, rating: r.rating, difficulty: r.difficulty || null, skill_match: r.skillMatch || null, comment: r.comment || '' }).select());
      },
      comment(oid, body) { return after(client.from('comments').insert({ opportunity_id: oid, author_id: user.id, body }).select()); },
      deleteComment(cid) { return after(client.from('comments').delete().eq('id', cid).select()); },
      async signOut() { try { await client.removeAllChannels(); } catch (e) {} await client.auth.signOut(); }
    };
    return store;
  }

  window.SGLive = { createLiveStore };
})();
