import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/AuthProvider";

type Partner = {
  id: string;
  name: string;
  description: string | null;
  contact_email: string | null;
  status: string;
};

type TransportOffer = {
  id: string;
  origin: string;
  destination: string;
  departure_at: string;
  operator_name: string;
  price_mga: number;
  status: string;
};

export default function AdminDashboard({ onClose }: { onClose: () => void }) {
  const { user, signOut } = useAuth();

  const [isAdmin, setIsAdmin] = useState(false);
  const [checkingAdmin, setCheckingAdmin] = useState(true);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [offers, setOffers] = useState<TransportOffer[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  async function checkAdmin() {
    if (!supabase || !user) {
      setIsAdmin(false);
      setCheckingAdmin(false);
      return;
    }

    setCheckingAdmin(true);

    const { data, error } = await supabase.rpc("is_admin");

    if (error) {
      setMessage("Vérification admin impossible : " + error.message);
      setIsAdmin(false);
    } else {
      setIsAdmin(data === true);
    }

    setCheckingAdmin(false);
  }

  async function loadData() {
    if (!supabase) return;

    setLoading(true);
    setMessage("");

    const [partnersResult, offersResult] = await Promise.all([
      supabase
        .from("partners")
        .select("id, name, description, contact_email, status")
        .eq("status", "pending")
        .order("created_at", { ascending: false }),

      supabase
        .from("transport_offers")
        .select(
          "id, origin, destination, departure_at, operator_name, price_mga, status",
        )
        .eq("status", "pending_review")
        .order("created_at", { ascending: false }),
    ]);

    if (partnersResult.error) {
      setMessage("Erreur partenaires : " + partnersResult.error.message);
    } else {
      setPartners(partnersResult.data ?? []);
    }

    if (offersResult.error) {
      setMessage("Erreur offres : " + offersResult.error.message);
    } else {
      setOffers(offersResult.data ?? []);
    }

    setLoading(false);
  }

  async function reviewPartner(
    partnerId: string,
    status: "approved" | "rejected",
  ) {
    if (!supabase) return;

    const { error } = await supabase.rpc("admin_review_partner", {
      target_partner_id: partnerId,
      target_status: status,
    });

    if (error) {
      setMessage("Erreur partenaire : " + error.message);
      return;
    }

    setMessage(
      status === "approved"
        ? "Partenaire approuvé avec succès."
        : "Demande partenaire rejetée.",
    );

    await loadData();
  }

  async function reviewOffer(
    offerId: string,
    status: "published" | "rejected",
  ) {
    if (!supabase) return;

    const { error } = await supabase.rpc("admin_review_transport_offer", {
      target_offer_id: offerId,
      target_status: status,
    });

    if (error) {
      setMessage("Erreur offre : " + error.message);
      return;
    }

    setMessage(
      status === "published" ? "Offre publiée avec succès." : "Offre rejetée.",
    );

    await loadData();
  }

  useEffect(() => {
    void checkAdmin();
  }, [user?.id]);

  useEffect(() => {
    if (isAdmin) {
      void loadData();
    }
  }, [isAdmin]);

  const formatPrice = (price: number) =>
    Number(price).toLocaleString("fr-FR") + " Ar";

  if (checkingAdmin) {
    return (
      <main className="min-h-screen bg-[#f7f5fc] flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl p-8 shadow-lg text-center">
          <div className="animate-spin rounded-full h-10 w-10 border-4 border-purple-200 border-t-purple-700 mx-auto mb-4" />
          <p className="text-gray-600 font-medium">
            Vérification des droits administrateur…
          </p>
        </div>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="min-h-screen bg-[#f7f5fc] flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl shadow-xl p-8 text-center max-w-md w-full">
          <h2 className="text-2xl font-bold text-[#261447] mb-3">
            Connexion requise
          </h2>
          <p className="text-gray-500 mb-6">
            Connecte-toi pour accéder à l'administration EVENTORA.
          </p>
          <button
            onClick={onClose}
            className="bg-[#5425a5] text-white px-6 py-3 rounded-xl font-semibold"
          >
            Retour au site
          </button>
        </div>
      </main>
    );
  }

  if (!isAdmin) {
    return (
      <main className="min-h-screen bg-[#f7f5fc] flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl shadow-xl p-8 text-center max-w-md w-full">
          <div className="text-5xl mb-4">🔒</div>
          <h2 className="text-2xl font-bold text-[#261447] mb-3">
            Accès refusé
          </h2>
          <p className="text-gray-500 mb-4">
            Ce compte ne possède pas les droits administrateur.
          </p>
          {message && <p className="text-red-600 text-sm mb-4">{message}</p>}
          <button
            onClick={onClose}
            className="bg-[#5425a5] text-white px-6 py-3 rounded-xl font-semibold"
          >
            Retour au site
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f7f5fc] text-[#261447] flex flex-col md:flex-row">
      {/* MENU LATERAL */}
      <aside className="w-full md:w-64 bg-[#21113d] text-white md:min-h-screen p-6 flex flex-col">
        <div className="mb-10">
          <h1 className="text-3xl font-black tracking-tight">
            EVENTORA<span className="text-[#d8b66a]">.</span>
          </h1>
          <p className="text-purple-300 text-xs tracking-[0.25em] mt-1">
            MADAGASCAR
          </p>
          <div className="mt-4 text-xs uppercase tracking-widest text-purple-300">
            Administration
          </div>
        </div>

        <nav className="space-y-2 flex-1">
          <div className="bg-[#5425a5] rounded-xl px-4 py-3 font-semibold flex items-center gap-3">
            <span>▦</span> Tableau de bord
          </div>
          <div className="text-purple-200 px-4 py-3 rounded-xl flex items-center gap-3">
            <span>♙</span> Partenaires
          </div>
          <div className="text-purple-200 px-4 py-3 rounded-xl flex items-center gap-3">
            <span>⇄</span> Transport
          </div>
          <div className="text-purple-200 px-4 py-3 rounded-xl flex items-center gap-3">
            <span>◈</span> Billetterie
          </div>
          <div className="text-purple-200 px-4 py-3 rounded-xl flex items-center gap-3">
            <span>⚙</span> Paramètres
          </div>
        </nav>

        <div className="border-t border-purple-800 pt-5 mt-6">
          <p className="text-xs text-purple-300 mb-1">Connecté en tant que</p>
          <p className="text-sm font-semibold truncate">
            {user.email || "Administrateur"}
          </p>
          <button
            onClick={async () => {
              await signOut();
              onClose();
            }}
            className="mt-4 w-full text-left text-sm text-purple-200 hover:text-white"
          >
            ↪ Déconnexion
          </button>
        </div>
      </aside>

      {/* CONTENU PRINCIPAL */}
      <div className="flex-1 min-w-0">
        <header className="bg-white border-b border-purple-100 px-5 md:px-8 py-5 flex flex-wrap justify-between items-center gap-4">
          <div>
            <p className="text-xs text-gray-400 uppercase tracking-widest">
              Espace administrateur
            </p>
            <h2 className="text-2xl font-bold text-[#261447]">
              Tableau de bord
            </h2>
          </div>

          <div className="flex gap-3">
            <button
              onClick={() => void loadData()}
              disabled={loading}
              className="bg-purple-50 text-[#5425a5] px-4 py-2.5 rounded-xl font-semibold hover:bg-purple-100 disabled:opacity-50"
            >
              {loading ? "Actualisation…" : "↻ Actualiser"}
            </button>
            <button
              onClick={onClose}
              className="bg-[#5425a5] text-white px-4 py-2.5 rounded-xl font-semibold hover:bg-[#432080]"
            >
              Retour au site
            </button>
          </div>
        </header>

        <div className="p-5 md:p-8 space-y-8">
          {/* INTRODUCTION */}
          <section>
            <h3 className="text-xl font-bold">Bienvenue dans EVENTORA</h3>
            <p className="text-gray-500 mt-1">
              Voici un aperçu des demandes nécessitant ton attention.
            </p>
          </section>

          {/* STATISTIQUES */}
          <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
            <article className="bg-white rounded-2xl p-6 shadow-sm border border-purple-100">
              <div className="flex justify-between items-center">
                <p className="text-gray-500 text-sm font-medium">
                  Partenaires en attente
                </p>
                <span className="bg-purple-100 text-purple-700 p-3 rounded-xl">
                  ♙
                </span>
              </div>
              <p className="text-3xl font-black mt-4">{partners.length}</p>
              <p className="text-xs text-gray-400 mt-2">Demandes à examiner</p>
            </article>

            <article className="bg-white rounded-2xl p-6 shadow-sm border border-purple-100">
              <div className="flex justify-between items-center">
                <p className="text-gray-500 text-sm font-medium">
                  Offres à vérifier
                </p>
                <span className="bg-amber-100 text-amber-700 p-3 rounded-xl">
                  ⇄
                </span>
              </div>
              <p className="text-3xl font-black mt-4">{offers.length}</p>
              <p className="text-xs text-gray-400 mt-2">Offres de transport</p>
            </article>

            <article className="bg-gradient-to-br from-[#5425a5] to-[#29134e] rounded-2xl p-6 shadow-sm text-white">
              <div className="flex justify-between items-center">
                <p className="text-purple-100 text-sm font-medium">
                  Statut plateforme
                </p>
                <span className="bg-white/15 p-3 rounded-xl">✦</span>
              </div>
              <p className="text-2xl font-black mt-4">Opérationnelle</p>
              <p className="text-xs text-purple-200 mt-2">
                Espace administrateur actif
              </p>
            </article>
          </section>

          {/* MESSAGE */}
          {message && (
            <div
              role="status"
              className="bg-purple-50 border border-purple-200 text-[#5425a5] rounded-xl px-5 py-4 text-sm"
            >
              {message}
            </div>
          )}

          {/* PARTENAIRES */}
          <section className="bg-white rounded-2xl shadow-sm border border-purple-100 overflow-hidden">
            <div className="px-6 py-5 border-b border-gray-100 flex flex-wrap justify-between items-center gap-3">
              <div>
                <h3 className="text-lg font-bold">Demandes de partenaires</h3>
                <p className="text-sm text-gray-400 mt-1">
                  Vérifie les nouveaux partenaires de la plateforme.
                </p>
              </div>
              <span className="bg-purple-100 text-[#5425a5] rounded-full px-3 py-1 text-sm font-bold">
                {partners.length} en attente
              </span>
            </div>

            <div className="p-6">
              {partners.length === 0 ? (
                <div className="text-center py-10">
                  <div className="text-4xl mb-3">✓</div>
                  <p className="font-semibold text-gray-600">
                    Aucune demande en attente
                  </p>
                  <p className="text-sm text-gray-400 mt-1">
                    Les nouvelles demandes apparaîtront ici.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {partners.map((partner) => (
                    <article
                      key={partner.id}
                      className="border border-gray-100 rounded-xl p-5 hover:border-purple-200 transition"
                    >
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        <div className="min-w-0">
                          <h4 className="font-bold text-lg">{partner.name}</h4>
                          <p className="text-sm text-gray-500 mt-1">
                            {partner.description || "Aucune description"}
                          </p>
                          <p className="text-sm text-purple-700 mt-2 break-all">
                            {partner.contact_email || "Aucun email renseigné"}
                          </p>
                          <span className="inline-block mt-3 bg-amber-50 text-amber-700 text-xs font-semibold px-3 py-1 rounded-full">
                            En attente
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <button
                            onClick={() =>
                              void reviewPartner(partner.id, "approved")
                            }
                            className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 rounded-lg text-sm font-semibold"
                          >
                            ✓ Approuver
                          </button>
                          <button
                            onClick={() =>
                              void reviewPartner(partner.id, "rejected")
                            }
                            className="bg-red-50 hover:bg-red-100 text-red-700 px-4 py-2.5 rounded-lg text-sm font-semibold"
                          >
                            ✕ Rejeter
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* TRANSPORT */}
          <section className="bg-white rounded-2xl shadow-sm border border-purple-100 overflow-hidden">
            <div className="px-6 py-5 border-b border-gray-100 flex flex-wrap justify-between items-center gap-3">
              <div>
                <h3 className="text-lg font-bold">
                  Offres de transport à vérifier
                </h3>
                <p className="text-sm text-gray-400 mt-1">
                  Examine et publie les offres proposées.
                </p>
              </div>
              <span className="bg-amber-100 text-amber-700 rounded-full px-3 py-1 text-sm font-bold">
                {offers.length} en attente
              </span>
            </div>

            <div className="p-6">
              {offers.length === 0 ? (
                <div className="text-center py-10">
                  <div className="text-4xl mb-3">⇄</div>
                  <p className="font-semibold text-gray-600">
                    Aucune offre à vérifier
                  </p>
                  <p className="text-sm text-gray-400 mt-1">
                    Les offres soumises apparaîtront ici.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {offers.map((offer) => (
                    <article
                      key={offer.id}
                      className="border border-gray-100 rounded-xl p-5 hover:border-purple-200 transition"
                    >
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        <div className="min-w-0">
                          <h4 className="font-bold text-lg">
                            {offer.origin} → {offer.destination}
                          </h4>
                          <p className="text-sm text-gray-500 mt-2">
                            Transporteur : {offer.operator_name}
                          </p>
                          <p className="text-sm text-gray-500 mt-1">
                            Départ :{" "}
                            {new Date(offer.departure_at).toLocaleString(
                              "fr-FR",
                            )}
                          </p>
                          <p className="text-[#5425a5] font-bold mt-2">
                            {formatPrice(offer.price_mga)}
                          </p>
                          <span className="inline-block mt-3 bg-amber-50 text-amber-700 text-xs font-semibold px-3 py-1 rounded-full">
                            En attente de vérification
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <button
                            onClick={() =>
                              void reviewOffer(offer.id, "published")
                            }
                            className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 rounded-lg text-sm font-semibold"
                          >
                            ✓ Publier
                          </button>
                          <button
                            onClick={() =>
                              void reviewOffer(offer.id, "rejected")
                            }
                            className="bg-red-50 hover:bg-red-100 text-red-700 px-4 py-2.5 rounded-lg text-sm font-semibold"
                          >
                            ✕ Rejeter
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </section>

          <footer className="text-center text-xs text-gray-400 py-4">
            EVENTORA Madagascar · Administration
          </footer>
        </div>
      </div>
    </main>
  );
}
