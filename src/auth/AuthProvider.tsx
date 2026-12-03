import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { User } from "@supabase/supabase-js";
import { isSupabaseConfigured, supabase } from "../lib/supabase";

type AuthContextValue = {
  user: User | null;
  isConfigured: boolean;
  isLoading: boolean;
  initializationError: string | null;

  hasPartnerAccess: boolean;
  isPartnerLoading: boolean;
  partnerAccessError: string | null;

  signIn: (email: string, password: string) => Promise<void>;
  signUp: (
    displayName: string,
    email: string,
    password: string,
  ) => Promise<{ needsEmailConfirmation: boolean }>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(isSupabaseConfigured);
  const [initializationError, setInitializationError] = useState<string | null>(
    null,
  );

  const [hasPartnerAccess, setHasPartnerAccess] = useState(false);
  const [isPartnerLoading, setIsPartnerLoading] = useState(false);
  const [partnerAccessError, setPartnerAccessError] = useState<string | null>(
    null,
  );

  useEffect(() => {
    if (!supabase) {
      setIsLoading(false);
      return;
    }

    let active = true;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;

      setUser(session?.user ?? null);
      setIsLoading(false);
      setInitializationError(null);
    });

    void supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!active) return;

        if (error) {
          setInitializationError(error.message);
        } else {
          setUser(data.session?.user ?? null);
        }

        setIsLoading(false);
      })
      .catch((error: unknown) => {
        if (!active) return;

        setInitializationError(
          error instanceof Error
            ? error.message
            : "Impossible de vérifier la session Supabase.",
        );

        setIsLoading(false);
      });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  // Vérifier le rôle et le statut du partenaire connecté
  useEffect(() => {
    let active = true;

    const checkPartnerAccess = async () => {
      setHasPartnerAccess(false);
      setPartnerAccessError(null);

      if (!user || !supabase) {
        setIsPartnerLoading(false);
        return;
      }

      setIsPartnerLoading(true);

      try {
        const [roleResult, partnerResult] = await Promise.all([
          supabase
            .from("user_roles")
            .select("role")
            .eq("user_id", user.id)
            .eq("role", "partner")
            .maybeSingle(),

          supabase
            .from("partners")
            .select("id")
            .eq("owner_user_id", user.id)
            .eq("status", "approved")
            .limit(1),
        ]);

        if (!active) return;

        if (roleResult.error) {
          throw roleResult.error;
        }

        if (partnerResult.error) {
          throw partnerResult.error;
        }

        const hasRole = roleResult.data?.role === "partner";
        const hasApprovedPartner = (partnerResult.data?.length ?? 0) > 0;

        setHasPartnerAccess(hasRole && hasApprovedPartner);
      } catch (error: unknown) {
        if (!active) return;

        setHasPartnerAccess(false);
        setPartnerAccessError(
          error instanceof Error
            ? error.message
            : "Impossible de vérifier les droits partenaire.",
        );
      } finally {
        if (active) {
          setIsPartnerLoading(false);
        }
      }
    };

    void checkPartnerAccess();

    return () => {
      active = false;
    };
  }, [user]);

  const signIn = async (email: string, password: string) => {
    if (!supabase) throw new Error("Supabase n’est pas configuré.");

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) throw error;
  };

  const signUp = async (
    displayName: string,
    email: string,
    password: string,
  ) => {
    if (!supabase) throw new Error("Supabase n’est pas configuré.");

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { display_name: displayName } },
    });

    if (error) throw error;

    return { needsEmailConfirmation: data.session === null };
  };

  const signOut = async () => {
    if (!supabase) throw new Error("Supabase n’est pas configuré.");

    const { error } = await supabase.auth.signOut();

    if (error) throw error;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isConfigured: isSupabaseConfigured,
        isLoading,
        initializationError,

        hasPartnerAccess,
        isPartnerLoading,
        partnerAccessError,

        signIn,
        signUp,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth doit être utilisé dans AuthProvider.");
  }

  return context;
}
