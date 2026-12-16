import React, { useState, useEffect } from 'react';
import { Mail, Phone, MapPin } from 'lucide-react';

const FORMULA_PREFIX = 'Bonjour, je souhaite recevoir un devis pour : ';
const GOOGLE_ADS_CONVERSION_ID = 'AW-18553339337/bmfnCJrBuLYdEMn79Y5F';
const GA4_MEASUREMENT_ID = 'G-K9GX8P15XE';

const formatPhoneE164 = (rawPhone) => {
  if (!rawPhone) return '';
  const cleaned = rawPhone.replace(/[^\d+]/g, '');
  if (cleaned.startsWith('+')) return /^\+\d{8,15}$/.test(cleaned) ? cleaned : '';
  if (cleaned.startsWith('00')) {
    const intl = `+${cleaned.slice(2)}`;
    return /^\+\d{8,15}$/.test(intl) ? intl : '';
  }
  if (/^0[1-9]\d{8}$/.test(cleaned)) {
    return `+33${cleaned.slice(1)}`;
  }
  return '';
};

const Reservation = ({ selectedFormula }) => {
  const [formData, setFormData] = useState({
    society: '',
    fullName: '',
    email: '',
    phone: '',
    address: '',
    parking: '',
    message: ''
  });

  useEffect(() => {
    if (!selectedFormula) return;
    const cleanFormula = selectedFormula.replace(/\.$/, '');
    setFormData((prev) => {
      if (!prev.message.trim() || prev.message.startsWith(FORMULA_PREFIX)) {
        return {
          ...prev,
          message: `${FORMULA_PREFIX}${cleanFormula}.`
        };
      }
      return prev;
    });
  }, [selectedFormula]);

  // Enregistrement WebMCP (pré-remplissage sécurisé, validation humaine requise)
  useEffect(() => {
    if (
      typeof navigator === 'undefined' ||
      !navigator.modelContext ||
      typeof navigator.modelContext.registerTool !== 'function'
    ) {
      return;
    }

    const toolName = 'preparer_devis_massage_amma';

    navigator.modelContext.registerTool({
      name: toolName,
      description:
        "Pré-remplit le formulaire de demande de devis sous 48h pour une séance de massage Amma assis en entreprise à Lyon, dans ses quartiers (sans l'envoyer automatiquement).",
      inputSchema: {
        type: 'object',
        properties: {
          society: { type: 'string', description: "Nom de l'entreprise ou société" },
          fullName: { type: 'string', description: 'Nom complet du contact' },
          email: { type: 'string', description: 'Adresse e-mail professionnelle' },
          phone: { type: 'string', description: 'Numéro de téléphone' },
          address: { type: 'string', description: "Adresse et ville d'intervention souhaitées" },
          parking: {
            type: 'string',
            enum: ['oui', 'non', 'autre'],
            description: 'Disponibilité de stationnement (oui, non, autre)'
          },
          message: { type: 'string', description: 'Formule souhaitée, date, nombre de participants ou précisions' }
        },
        required: ['society', 'fullName', 'email', 'phone', 'address']
      },
      execute: async (args = {}) => {
        setFormData((prev) => ({
          society: args.society ?? prev.society,
          fullName: args.fullName ?? prev.fullName,
          email: args.email ?? prev.email,
          phone: args.phone ?? prev.phone,
          address: args.address ?? prev.address,
          parking: ['oui', 'non', 'autre'].includes(args.parking) ? args.parking : prev.parking,
          message: args.message ?? prev.message
        }));

        document.getElementById('reservation')?.scrollIntoView({ behavior: 'smooth' });

        return {
          status: 'prefilled',
          message:
            "Le formulaire de demande de devis a été pré-rempli. Le visiteur peut vérifier ses informations et cliquer sur « Recevez un devis sous 48 heures » pour valider l'envoi."
        };
      }
    });

    return () => {
      if (typeof navigator.modelContext?.unregisterTool === 'function') {
        navigator.modelContext.unregisterTool(toolName);
      }
    };
  }, []);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState(null); // null | 'success' | 'error'

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setSubmitStatus(null);

    const payload = {
      societe: formData.society,
      nom: formData.fullName,
      email: formData.email,
      telephone: formData.phone,
      adresse: formData.address,
      stationnement: formData.parking,
      message: formData.message
    };

    try {
      const response = await fetch('https://sebastien-n8n.duckdns.org/webhook/35086870-4cee-4a31-b1d4-1ba7decf2d4a', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      if (response.ok) {
        setSubmitStatus('success');

        const isLocalhost =
          typeof window !== 'undefined' &&
          ['localhost', '127.0.0.1'].includes(window.location.hostname);

        // Suivi de conversion Google Ads & GA4 (uniquement en production après succès n8n)
        if (!isLocalhost && typeof window !== 'undefined' && typeof window.gtag === 'function') {
          const normalizedEmail = formData.email.trim().toLowerCase();
          const normalizedPhone = formatPhoneE164(formData.phone);
          const userData = {};
          if (normalizedEmail) userData.email = normalizedEmail;
          if (normalizedPhone) userData.phone_number = normalizedPhone;
          if (Object.keys(userData).length > 0) {
            window.gtag('set', 'user_data', userData);
          }

          const transactionId = `lead_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

          window.gtag('event', 'conversion', {
            send_to: GOOGLE_ADS_CONVERSION_ID,
            value: 1.0,
            currency: 'EUR',
            transaction_id: transactionId
          });

          if (GA4_MEASUREMENT_ID) {
            window.gtag('event', 'generate_lead', {
              send_to: GA4_MEASUREMENT_ID,
              value: 1.0,
              currency: 'EUR'
            });
          }
        }
        setFormData({
          society: '',
          fullName: '',
          email: '',
          phone: '',
          address: '',
          parking: '',
          message: ''
        });
      } else {
        setSubmitStatus('error');
      }
    } catch (error) {
      console.error('Error submitting form:', error);
      setSubmitStatus('error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section id="reservation" className="py-24 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-secondary rounded-[3rem] overflow-hidden shadow-2xl flex flex-col lg:flex-row">
          <div className="lg:w-1/2 p-12 md:p-16 text-white">
            <h2 className="text-3xl md:text-4xl font-serif mb-8">Organisez votre séance bien-être à Lyon</h2>
            <p className="text-white/80 text-lg mb-12 font-light">
               Prêt à prendre soin de vos équipes ? Contactez-moi pour planifier votre séance à Lyon, dans ses quartiers.
            </p>
            
            <div className="space-y-6">
              {[
                "Intervention directe dans vos bureaux à Lyon (salle de réunion, espace calme, événement)",
                "Massage assis habillé, sans huile, sur chaise ergonomique fournie",
                "Soulagement ciblé du dos, des épaules, de la nuque et de la fatigue mentale",
                "Durées souples (15, 20 ou 30 min) adaptées au planning de chaque collaborateur",
                "Réponse et devis personnalisé transmis sous 48 heures"
              ].map((benefit, i) => (
                <div key={i} className="flex items-start gap-4">
                  <div className="mt-1 w-5 h-5 bg-white/10 rounded-full flex items-center justify-center shrink-0">
                    <div className="w-1.5 h-1.5 bg-accent rounded-full" />
                  </div>
                  <p className="text-white/90 font-light leading-snug">{benefit}</p>
                </div>
              ))}
              
              <div className="pt-6 border-t border-white/10 opacity-0 h-0" />
            </div>
          </div>
          
          <div className="lg:w-1/2 bg-white p-12 md:p-16">
            <form
              onSubmit={handleSubmit}
              className="space-y-6"
              toolname="preparer_devis_massage_amma"
              tooldescription="Pré-remplit le formulaire de demande de devis sous 48h pour une intervention de massage Amma assis en entreprise à Lyon, dans ses quartiers. L'utilisateur vérifie puis clique sur Envoyer."
            >
              {/* Ligne 1 : Société & Nom Complet */}
              <div className="grid grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label htmlFor="res-society" className="text-sm font-medium text-gray-700">Société</label>
                  <input 
                    id="res-society"
                    type="text" 
                    name="society" 
                    value={formData.society}
                    onChange={handleChange}
                    required 
                    className="w-full px-4 py-3 bg-primary/50 border-none rounded-xl focus:ring-2 focus:ring-secondary/20 outline-none" 
                    placeholder="Votre société *" 
                  />
                </div>
                <div className="space-y-2">
                  <label htmlFor="res-fullName" className="text-sm font-medium text-gray-700">Nom complet</label>
                  <input 
                    id="res-fullName"
                    type="text" 
                    name="fullName" 
                    value={formData.fullName}
                    onChange={handleChange}
                    required 
                    className="w-full px-4 py-3 bg-primary/50 border-none rounded-xl focus:ring-2 focus:ring-secondary/20 outline-none" 
                    placeholder="Votre nom *" 
                  />
                </div>
              </div>

              {/* Ligne 2 : Email & Téléphone */}
              <div className="grid grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label htmlFor="res-email" className="text-sm font-medium text-gray-700">Email</label>
                  <input 
                    id="res-email"
                    type="email" 
                    name="email" 
                    value={formData.email}
                    onChange={handleChange}
                    required 
                    className="w-full px-4 py-3 bg-primary/50 border-none rounded-xl focus:ring-2 focus:ring-secondary/20 outline-none" 
                    placeholder="Votre email *" 
                  />
                </div>
                <div className="space-y-2">
                  <label htmlFor="res-phone" className="text-sm font-medium text-gray-700">Téléphone</label>
                  <input 
                    id="res-phone"
                    type="tel" 
                    name="phone" 
                    value={formData.phone}
                    onChange={handleChange}
                    required 
                    className="w-full px-4 py-3 bg-primary/50 border-none rounded-xl focus:ring-2 focus:ring-secondary/20 outline-none" 
                    placeholder="Votre numéro *" 
                  />
                </div>
              </div>

              {/* Ligne 3 : Adresse d'intervention & Stationnement */}
              <div className="grid grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label htmlFor="res-address" className="text-sm font-medium text-gray-700">Adresse d'intervention</label>
                  <input 
                    id="res-address"
                    type="text" 
                    name="address" 
                    value={formData.address}
                    onChange={handleChange}
                    className="w-full px-4 py-3 bg-primary/50 border-none rounded-xl focus:ring-2 focus:ring-secondary/20 outline-none" 
                    required
                    placeholder="Adresse et ville *"
                  />
                </div>
                <div className="space-y-2">
                  <label htmlFor="res-parking" className="text-sm font-medium text-gray-700">Stationnement</label>
                  <select 
                    id="res-parking"
                    name="parking" 
                    value={formData.parking}
                    onChange={handleChange}
                    className="w-full px-4 py-3 bg-primary/50 border-none rounded-xl focus:ring-2 focus:ring-secondary/20 outline-none text-gray-500"
                  >
                    <option value="" disabled>Place de parking disponible ?</option>
                    <option value="oui">Oui</option>
                    <option value="non">Non</option>
                    <option value="autre">Autre / Zone bleue / À préciser</option>
                  </select>
                </div>
              </div>

              {/* Ligne 4 : Message */}
              <div className="space-y-2">
                <label htmlFor="res-message" className="text-sm font-medium text-gray-700">Message</label>
                <textarea 
                  id="res-message"
                  name="message"
                  value={formData.message}
                  onChange={handleChange}
                  rows="4" 
                  className="w-full px-4 py-3 bg-primary/50 border-none rounded-xl focus:ring-2 focus:ring-secondary/20 outline-none resize-none" 
                  placeholder="Votre message..."
                ></textarea>
              </div>

              <button 
                type="submit"
                disabled={isSubmitting}
                className="w-full py-4 bg-secondary text-white rounded-xl font-semibold shadow-lg shadow-secondary/20 hover:bg-secondary/90 transition-all disabled:opacity-75"
              >
                {isSubmitting ? "Envoi en cours..." : "Recevez un devis sous 48 heures"}
              </button>

              {submitStatus === 'success' && (
                <p className="mt-4 text-sm text-green-600 text-center font-medium">
                  Votre demande a bien été envoyée !
                </p>
              )}
              {submitStatus === 'error' && (
                <p className="mt-4 text-sm text-red-600 text-center font-medium">
                  Une erreur est survenue, veuillez réessayer.
                </p>
              )}
            </form>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Reservation;
