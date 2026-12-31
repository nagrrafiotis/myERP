import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { supabase, isDemo } from "@/api/supabaseClient";
import { queryClientInstance } from "@/lib/query-client";

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [authError, setAuthError] = useState(null);
  const [isRecovery, setIsRecovery] = useState(false);

  const loadUser = useCallback(async () => {
    try {
      setUser(await base44.auth.me());
      setAuthError(null);
    } catch (error) {
      setUser(null);
      setAuthError(error.status === 401 ? null : error);
    }
    setIsLoadingAuth(false);
  }, []);

  useEffect(() => {
    loadUser();
    if (isDemo) return;
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setIsRecovery(true);
      if (event === "SIGNED_OUT") queryClientInstance.clear();
      // Supabase asks not to call it again from inside this callback.
      if (["SIGNED_IN", "SIGNED_OUT", "USER_UPDATED"].includes(event)) setTimeout(loadUser, 0);
    });
    return () => data.subscription.unsubscribe();
  }, [loadUser]);

  return (
    <AuthContext.Provider value={{ user, isAuthenticated: !!user, isLoadingAuth, authError, isRecovery, endRecovery: () => setIsRecovery(false), reload: loadUser, logout: () => base44.auth.logout() }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within an AuthProvider");
  return context;
};
