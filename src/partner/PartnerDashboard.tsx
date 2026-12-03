import { useEffect, useState } from "react";
import { useAuth } from "../auth/AuthProvider";
import { supabase } from "../lib/supabase";

type PartnerProfile = {
  id: string;
  name: string;
  description: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  website_url: string | null;
  status: string;
};

type PartnerEvent = {
  id: string;
  title: string;
  description: string | null;
  venue_name: string | null;
  city: string;
  starts_at: string;
  ends_at: string | null;
  status: string;
  category: string;
  image_url: string | null;
};

function formatEventDate(value: string) {
  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Indian/Antananarivo",
  }).format(new Date(value));
}

function getStatusLabel(status: string) {
  if (status === "draft") return "Brouillon";
  if (status === "pending_review") return "En attente de validation";
  if (status === "published") return "Publié";
  if (status === "rejected") return "Refusé";

  return status;
}

function toMadagascarDateTimeInput(value: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Indian/Antananarivo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(value));

  const part = (type: string) =>
    parts.find((item) => item.type === type)?.value || "";

  return `${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${part("minute")}`;
}

function madagascarDateTimeToIso(value: string) {
  return new Date(`${value}:00+03:00`).toISOString();
}

export default function PartnerDashboard({ onClose }: { onClose: () => void }) {
  const [eventForm, setEventForm] = useState({
    title: "",
    description: "",
    venue_name: "",
    city: "Antananarivo",
    starts_at: "",
    ends_at: "",
    category: "Événement",
    image_url: "",
  });

  const [creatingEvent, setCreatingEvent] = useState(false);
  const [createEventError, setCreateEventError] = useState<string | null>(null);
  const [createEventSuccess, setCreateEventSuccess] = useState<string | null>(
    null,
  );

  const [editingEventId, setEditingEventId] = useState<string | null>(null);

  const [editForm, setEditForm] = useState({
    title: "",
    description: "",
    venue_name: "",
    city: "",
    starts_at: "",
    category: "",
    image_url: "",
  });

  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [editSuccess, setEditSuccess] = useState<string | null>(null);

  const { user, hasPartnerAccess, isPartnerLoading } = useAuth();

  const [partner, setPartner] = useState<PartnerProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [events, setEvents] = useState<PartnerEvent[]>([]);
  const [eventsLoading, setEventsLoading] = useState(true);
  const [eventsError, setEventsError] = useState<string | null>(null);

  // Charger le profil partenaire
  useEffect(() => {
    let active = true;

    async function loadPartnerProfile() {
      if (!user || !hasPartnerAccess || !supabase) {
        setPartner(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);

      const { data, error } = await supabase
        .from("partners")
        .select(
          "id, name, description, contact_email, contact_phone, website_url, status",
        )
        .eq("owner_user_id", user.id)
        .eq("status", "approved")
        .limit(1)
        .maybeSingle();

      if (!active) return;

      if (error) {
        setError(error.message);
        setPartner(null);
      } else {
        setPartner(data as PartnerProfile | null);
      }

      setLoading(false);
    }

    void loadPartnerProfile();

    return () => {
      active = false;
    };
  }, [user?.id, hasPartnerAccess]);

  // Charger les événements appartenant à ce partenaire
  useEffect(() => {
    let active = true;

    async function loadPartnerEvents() {
      if (!partner || !supabase) {
        setEvents([]);
        setEventsLoading(false);
        return;
      }

      setEventsLoading(true);
      setEventsError(null);

      const { data, error } = await supabase
        .from("events")
        .select(
          "id, title, description, venue_name, city, starts_at, ends_at, status, category, image_url",
        )
        .eq("partner_id", partner.id)
        .order("starts_at", { ascending: true });

      if (!active) return;

      if (error) {
        setEventsError(error.message);
        setEvents([]);
      } else {
        setEvents((data || []) as PartnerEvent[]);
      }

      setEventsLoading(false);
    }

    void loadPartnerEvents();

    return () => {
      active = false;
    };
  }, [partner?.id]);

  async function handleCreateEvent(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!user || !partner || !supabase) {
      setCreateEventError("Connexion ou profil partenaire manquant.");
      return;
    }

    if (
      !eventForm.title.trim() ||
      !eventForm.city.trim() ||
      !eventForm.starts_at
    ) {
      setCreateEventError("Le titre, la ville et la date sont obligatoires.");
      return;
    }

    setCreatingEvent(true);
    setCreateEventError(null);
    setCreateEventSuccess(null);

    const { data, error } = await supabase
      .from("events")
      .insert({
        partner_id: partner.id,
        created_by: user.id,
        title: eventForm.title.trim(),
        description: eventForm.description.trim() || null,
        venue_name: eventForm.venue_name.trim() || null,
        city: eventForm.city.trim(),
        starts_at: madagascarDateTimeToIso(eventForm.starts_at),
        ends_at: eventForm.ends_at
          ? madagascarDateTimeToIso(eventForm.ends_at)
          : null,
        category: eventForm.category.trim() || "Événement",
        image_url: eventForm.image_url.trim() || null,
        status: "draft",
      })
      .select(
        "id, title, description, venue_name, city, starts_at, ends_at, status, category, image_url",
      )
      .single();

    setCreatingEvent(false);

    if (error) {
      setCreateEventError(error.message);
      return;
    }

    setEvents((current) =>
      [...current, data as PartnerEvent].sort(
        (a, b) =>
          new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime(),
      ),
    );

    setEventForm({
      title: "",
      description: "",
      venue_name: "",
      city: "Antananarivo",
      starts_at: "",
      ends_at: "",
      category: "Événement",
      image_url: "",
    });

    setCreateEventSuccess("Votre événement a été créé en brouillon.");
  }

  function startEditingEvent(event: PartnerEvent) {
    if (event.status !== "draft") return;

    setEditingEventId(event.id);
    setEditError(null);
    setEditSuccess(null);

    setEditForm({
      title: event.title,
      description: event.description || "",
      venue_name: event.venue_name || "",
      city: event.city,
      starts_at: toMadagascarDateTimeInput(event.starts_at),
      category: event.category || "Événement",
      image_url: event.image_url || "",
    });
  }

  async function handleUpdateEvent(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!user || !partner || !editingEventId || !supabase) {
      setEditError("Profil partenaire ou événement manquant.");
      return;
    }

    if (
      !editForm.title.trim() ||
      !editForm.city.trim() ||
      !editForm.starts_at
    ) {
      setEditError("Le titre, la ville et la date sont obligatoires.");
      return;
    }

    setSavingEdit(true);
    setEditError(null);
    setEditSuccess(null);

    const { data, error } = await supabase
      .from("events")
      .update({
        title: editForm.title.trim(),
        description: editForm.description.trim() || null,
        venue_name: editForm.venue_name.trim() || null,
        city: editForm.city.trim(),
        starts_at: madagascarDateTimeToIso(editForm.starts_at),
        category: editForm.category.trim() || "Événement",
        image_url: editForm.image_url.trim() || null,
      })
      .eq("id", editingEventId)
      .eq("partner_id", partner.id)
      .eq("status", "draft")
      .select(
        "id, title, description, venue_name, city, starts_at, ends_at, status, category, image_url",
      )
      .maybeSingle();

    setSavingEdit(false);

    if (error) {
      setEditError(error.message);
      return;
    }

    if (!data) {
      setEditError(
        "Aucun brouillon modifiable trouvé. Vérifiez que cet événement vous appartient.",
      );
      return;
    }

    setEvents((current) =>
      current.map((event) =>
        event.id === editingEventId ? (data as PartnerEvent) : event,
      ),
    );

    setEditingEventId(null);
    setEditSuccess("Votre événement a été modifié.");
  }

  if (isPartnerLoading || loading) {
    return (
      <section className="partner-dashboard">
        <h2>Espace partenaire</h2>
        <p>Chargement de votre espace…</p>
      </section>
    );
  }

  if (!hasPartnerAccess) {
    return (
      <section className="partner-dashboard">
        <h2>Accès refusé</h2>
        <p>
          Votre compte ne dispose pas encore de l’accès partenaire approuvé.
        </p>
        <button type="button" onClick={onClose}>
          ← Retour à EVENTORA
        </button>
      </section>
    );
  }

  if (error) {
    return (
      <section className="partner-dashboard">
        <h2>Espace partenaire</h2>
        <p role="alert">Erreur de chargement : {error}</p>
        <button type="button" onClick={onClose}>
          ← Retour à EVENTORA
        </button>
      </section>
    );
  }

  if (!partner) {
    return (
      <section className="partner-dashboard">
        <h2>Espace partenaire</h2>
        <p>Aucun profil partenaire approuvé n’a été trouvé.</p>
        <button type="button" onClick={onClose}>
          ← Retour à EVENTORA
        </button>
      </section>
    );
  }

  return (
    <section className="partner-dashboard">
      <button type="button" onClick={onClose}>
        ← Retour à EVENTORA
      </button>

      <div className="partner-dashboard-header">
        <div>
          <p className="partner-dashboard-eyebrow">
            EVENTORA · ESPACE PARTENAIRE
          </p>
          <h2>{partner.name}</h2>
        </div>

        <span className="partner-status-approved">Partenaire approuvé</span>
      </div>

      <div className="partner-profile-card">
        <h3>Votre profil</h3>

        <p>
          <strong>Description :</strong>{" "}
          {partner.description || "Aucune description renseignée."}
        </p>

        <p>
          <strong>Email :</strong> {partner.contact_email || "Non renseigné"}
        </p>

        <p>
          <strong>Téléphone :</strong>{" "}
          {partner.contact_phone || "Non renseigné"}
        </p>

        <p>
          <strong>Site web :</strong> {partner.website_url || "Non renseigné"}
        </p>
      </div>

      <div className="partner-dashboard-coming">
        <h3>Mes événements</h3>

        <h3>Créer un événement</h3>

        <form onSubmit={handleCreateEvent}>
          <label>
            Titre *
            <input
              required
              type="text"
              value={eventForm.title}
              onChange={(e) =>
                setEventForm({ ...eventForm, title: e.target.value })
              }
            />
          </label>

          <label>
            Description
            <textarea
              value={eventForm.description}
              onChange={(e) =>
                setEventForm({ ...eventForm, description: e.target.value })
              }
            />
          </label>

          <label>
            Lieu
            <input
              type="text"
              value={eventForm.venue_name}
              onChange={(e) =>
                setEventForm({ ...eventForm, venue_name: e.target.value })
              }
            />
          </label>

          <label>
            Ville *
            <input
              required
              type="text"
              value={eventForm.city}
              onChange={(e) =>
                setEventForm({ ...eventForm, city: e.target.value })
              }
            />
          </label>

          <label>
            Date et heure de début *
            <input
              required
              type="datetime-local"
              value={eventForm.starts_at}
              onChange={(e) =>
                setEventForm({ ...eventForm, starts_at: e.target.value })
              }
            />
          </label>

          <label>
            Date et heure de fin
            <input
              type="datetime-local"
              value={eventForm.ends_at}
              onChange={(e) =>
                setEventForm({ ...eventForm, ends_at: e.target.value })
              }
            />
          </label>

          <label>
            Catégorie
            <input
              type="text"
              value={eventForm.category}
              onChange={(e) =>
                setEventForm({ ...eventForm, category: e.target.value })
              }
            />
          </label>

          <label>
            URL de l’image
            <input
              type="url"
              placeholder="https://..."
              value={eventForm.image_url}
              onChange={(e) =>
                setEventForm({ ...eventForm, image_url: e.target.value })
              }
            />
          </label>

          {createEventError && <p role="alert">{createEventError}</p>}

          {createEventSuccess && <p role="status">{createEventSuccess}</p>}

          <button type="submit" disabled={creatingEvent}>
            {creatingEvent ? "Création…" : "Créer en brouillon"}
          </button>
        </form>

        {editingEventId && (
          <div className="partner-profile-card">
            <h3>Modifier mon brouillon</h3>

            <form onSubmit={handleUpdateEvent}>
              <label>
                Titre *
                <input
                  required
                  value={editForm.title}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      title: e.target.value,
                    })
                  }
                />
              </label>

              <label>
                Description
                <textarea
                  value={editForm.description}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      description: e.target.value,
                    })
                  }
                />
              </label>

              <label>
                Lieu
                <input
                  value={editForm.venue_name}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      venue_name: e.target.value,
                    })
                  }
                />
              </label>

              <label>
                Ville *
                <input
                  required
                  value={editForm.city}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      city: e.target.value,
                    })
                  }
                />
              </label>

              <label>
                Date et heure de début *
                <input
                  required
                  type="datetime-local"
                  value={editForm.starts_at}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      starts_at: e.target.value,
                    })
                  }
                />
              </label>

              <label>
                Catégorie
                <input
                  value={editForm.category}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      category: e.target.value,
                    })
                  }
                />
              </label>

              <label>
                URL de l’image
                <input
                  type="url"
                  value={editForm.image_url}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      image_url: e.target.value,
                    })
                  }
                />
              </label>

              {editError && <p role="alert">{editError}</p>}

              {editSuccess && <p role="status">{editSuccess}</p>}

              <button type="submit" disabled={savingEdit}>
                {savingEdit ? "Enregistrement…" : "Enregistrer"}
              </button>

              <button
                type="button"
                onClick={() => setEditingEventId(null)}
                disabled={savingEdit}
              >
                Annuler
              </button>
            </form>
          </div>
        )}

        {eventsLoading && <p>Chargement de vos événements…</p>}

        {eventsError && (
          <p role="alert">
            Erreur de chargement des événements : {eventsError}
          </p>
        )}

        {!eventsLoading && !eventsError && events.length === 0 && (
          <p>Vous n’avez pas encore d’événement associé à votre compte.</p>
        )}

        {!eventsLoading && !eventsError && events.length > 0 && (
          <div className="partner-events-list">
            <p>{events.length} événement(s) trouvé(s)</p>

            {events.map((event) => (
              <article key={event.id} className="partner-profile-card">
                {event.image_url && (
                  <img
                    src={event.image_url}
                    alt={event.title}
                    style={{
                      width: "100%",
                      maxWidth: "320px",
                      height: "180px",
                      objectFit: "cover",
                      borderRadius: "12px",
                    }}
                  />
                )}

                <h4>{event.title}</h4>

                <p>
                  <strong>Statut :</strong> {getStatusLabel(event.status)}
                </p>

                <p>
                  <strong>Catégorie :</strong> {event.category}
                </p>

                <p>
                  <strong>Date :</strong> {formatEventDate(event.starts_at)}
                </p>

                <p>
                  <strong>Lieu :</strong>{" "}
                  {event.venue_name || "Lieu non renseigné"}
                </p>

                <p>
                  <strong>Ville :</strong> {event.city}
                </p>

                {event.description && <p>{event.description}</p>}

                {event.status === "draft" && (
                  <button
                    type="button"
                    onClick={() => startEditingEvent(event)}
                  >
                    Modifier
                  </button>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
