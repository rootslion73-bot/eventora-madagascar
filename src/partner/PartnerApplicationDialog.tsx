import { useState, type FormEvent } from "react";
import { useAuth } from "../auth/AuthProvider";
import { supabase } from "../lib/supabase";

type Props = {
  onClose: () => void;
  onAuth: (mode: "login" | "signup") => void;
};

export default function PartnerApplicationDialog({ onClose, onAuth }: Props) {
  const { user } = useAuth();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [email, setEmail] = useState(user?.email ?? "");
  const [phone, setPhone] = useState("");
  const [website, setWebsite] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!user) {
      setError("Connectez-vous pour envoyer votre candidature.");
      return;
    }

    if (!supabase) {
      setError("La connexion à Supabase n'est pas disponible.");
      return;
    }

    if (!name.trim()) {
      setError("Le nom de votre activité est obligatoire.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const { error: insertError } = await supabase.from("partners").insert({
        owner_user_id: user.id,
        name: name.trim(),
        description: description.trim() || null,
        contact_email: email.trim() || null,
        contact_phone: phone.trim() || null,
        website_url: website.trim() || null,
      });

      if (insertError) {
        throw insertError;
      }

      setSubmitted(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible d'envoyer votre candidature.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="dialog-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="partner-dialog-title"
      >
        <button
          className="dialog-close"
          type="button"
          onClick={onClose}
          aria-label="Fermer"
        >
          ×
        </button>

        <div className="dialog-eyebrow">
          <span className="demo-dot" />
          ESPACE PARTENAIRE EVENTORA
        </div>

        <h2 id="partner-dialog-title">
          {submitted ? "Candidature envoyée !" : "Devenez partenaire"}
        </h2>

        {submitted ? (
          <div className="notice-box success-box" role="status">
            <span>
              <strong>Merci pour votre confiance !</strong>
              <small>
                Votre candidature a bien été enregistrée. Elle est maintenant en
                attente de validation par l'équipe EVENTORA.
              </small>
            </span>
          </div>
        ) : !user ? (
          <>
            <p className="dialog-description">
              Connectez-vous ou créez un compte pour présenter votre activité et
              rejoindre les partenaires EVENTORA.
            </p>

            <button
              className="dialog-primary"
              type="button"
              onClick={() => onAuth("login")}
            >
              Se connecter
            </button>

            <button
              className="dialog-primary"
              type="button"
              onClick={() => onAuth("signup")}
              style={{ marginTop: 10 }}
            >
              Créer un compte
            </button>
          </>
        ) : (
          <>
            <p className="dialog-description">
              Présentez votre entreprise, votre hébergement, votre activité
              événementielle ou votre service de transport.
            </p>

            <form className="stay-request-form" onSubmit={handleSubmit}>
              <label className="quantity-select">
                Nom de votre activité *
                <input
                  type="text"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Ex. Mada Events"
                  required
                  maxLength={150}
                />
              </label>

              <label className="quantity-select">
                Description de votre activité
                <textarea
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="Présentez votre entreprise et vos services..."
                  maxLength={2000}
                  rows={4}
                />
              </label>

              <label className="quantity-select">
                Adresse e-mail de contact
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="contact@entreprise.mg"
                />
              </label>

              <label className="quantity-select">
                Téléphone
                <input
                  type="tel"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  placeholder="+261 ..."
                />
              </label>

              <label className="quantity-select">
                Site web
                <input
                  type="url"
                  value={website}
                  onChange={(event) => setWebsite(event.target.value)}
                  placeholder="https://www.exemple.mg"
                />
              </label>

              {error && (
                <p className="auth-feedback auth-error" role="alert">
                  {error}
                </p>
              )}

              <div className="notice-box">
                <span>
                  <strong>Validation par EVENTORA</strong>
                  <small>
                    Votre candidature sera enregistrée en attente. Vous ne
                    pourrez pas approuver votre propre profil.
                  </small>
                </span>
              </div>

              <button
                className="dialog-primary"
                type="submit"
                disabled={loading}
              >
                {loading ? "Envoi en cours..." : "Envoyer ma candidature"}
              </button>
            </form>
          </>
        )}

        {submitted && (
          <button
            className="dialog-primary"
            type="button"
            onClick={onClose}
            style={{ marginTop: 16 }}
          >
            Terminer
          </button>
        )}
      </section>
    </div>
  );
}
