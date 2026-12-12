// Test-only stand-in for supabase-js: a signed-in super admin and empty tables.
(function () {
  const user = { id: "00000000-0000-0000-0000-000000000001", email: "admin@test.local", user_metadata: { full_name: "Test Admin" } };
  const session = { access_token: "test-token", refresh_token: "r", user, expires_at: Math.floor(Date.now() / 1000) + 3600 };
  const rows = { profiles: [{ id: user.id, role: "super_admin", full_name: "Test Admin", is_active: true }] };
  function builder(table) {
    let single = false, maybe = false;
    const result = () => {
      const data = rows[table] || [];
      if (single || maybe) return { data: data[0] || null, error: null };
      return { data, error: null, count: data.length };
    };
    const b = new Proxy({}, {
      get(_, prop) {
        if (prop === "then") return (res, rej) => Promise.resolve(result()).then(res, rej);
        if (prop === "single") return () => { single = true; return b; };
        if (prop === "maybeSingle") return () => { maybe = true; return b; };
        return () => b;
      }
    });
    return b;
  }
  const channel = () => { const c = { on: () => c, subscribe: (cb) => { try { cb && cb("SUBSCRIBED"); } catch (_) {} return c; }, unsubscribe: () => Promise.resolve() }; return c; };
  window.supabase = {
    createClient() {
      return {
        auth: {
          getSession: async () => ({ data: { session }, error: null }),
          getUser: async () => ({ data: { user }, error: null }),
          onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
          signOut: async () => ({ error: null }),
          refreshSession: async () => ({ data: { session }, error: null }),
        },
        from: builder,
        rpc: () => builder("rpc"),
        channel, removeChannel: () => {}, removeAllChannels: () => {},
        functions: { invoke: async () => ({ data: null, error: null }) },
        storage: { from: () => ({ upload: async () => ({}), getPublicUrl: () => ({ data: { publicUrl: "" } }), createSignedUrl: async () => ({ data: null }) }) },
      };
    }
  };
})();
