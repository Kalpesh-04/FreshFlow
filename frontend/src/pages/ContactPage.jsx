import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  Mail,
  Phone,
  MapPin,
  Send,
  CheckCircle2,
  Clock,
  Github,
  Linkedin,
  Twitter,
  Globe,
  ExternalLink,
  Navigation,
} from 'lucide-react';
import PublicHeader from '../components/PublicHeader';
import PublicFooter from '../components/PublicFooter';
import SeoHead from '../components/SeoHead';
import AnimatedBackdrop from '../components/AnimatedBackdrop';
import api, { extractErrorMessage } from '../api/client';

const OFFICE_MAPS_URL =
  'https://www.google.com/maps/search/?api=1&query=Shivalik+Shilp-2,+Near+Keshavbaug,+Judges+Bunglow+Road,+Opposite+ITC+Narmada,+Suryapooja+Block+B,+Vastrapur,+Ahmedabad,+Gujarat+380015';

const OFFICE_MAPS_EMBED_URL =
  'https://maps.google.com/maps?q=Shivalik+Shilp-2,+Near+Keshavbaug,+Judges+Bunglow+Road,+Opposite+ITC+Narmada,+Suryapooja+Block+B,+Vastrapur,+Ahmedabad,+Gujarat+380015,+India&t=&z=16&ie=UTF8&iwloc=&output=embed';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ContactPage() {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const validate = () => {
    const next = {};
    if (form.name.trim().length < 2) next.name = 'Please enter your full name (min. 2 characters).';
    if (!EMAIL_RE.test(form.email.trim())) next.email = 'Please enter a valid email address.';
    if (form.subject.trim().length < 3) next.subject = 'Please enter a subject (min. 3 characters).';
    if (form.message.trim().length < 10) next.message = 'Please enter a message of at least 10 characters.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((p) => ({ ...p, [name]: value }));
    if (errors[name]) setErrors((p) => ({ ...p, [name]: '' }));
    setSubmitError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSuccessMsg('');
    setSubmitError('');
    if (!validate()) return;

    setSubmitting(true);
    try {
      const { data } = await api.post('/contact', {
        name: form.name.trim(),
        email: form.email.trim(),
        subject: form.subject.trim(),
        message: form.message.trim(),
      });
      setSuccessMsg(data.message || 'Message sent successfully!');
      setForm({ name: '', email: '', subject: '', message: '' });
    } catch (err) {
      setSubmitError(extractErrorMessage(err, 'Failed to send your message. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <SeoHead
        title="Contact Us"
        description="Get in touch with the FreshFlow team for supplier onboarding, NGO partnerships, technical support, or MCA project inquiries."
      />
      <PublicHeader />

      {/* Header Banner */}
      <section className="relative mt-16 overflow-hidden bg-gradient-to-br from-forest-950 via-forest-900 to-emerald-800 py-16 text-white sm:mt-[72px] sm:py-20">
        <AnimatedBackdrop variant="dark" />
        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55 }} className="max-w-2xl">
            <span className="inline-block rounded-full bg-emerald-400/20 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-emerald-200 ring-1 ring-inset ring-emerald-300/30">
              Contact FreshFlow
            </span>
            <h1 className="mt-4 text-4xl font-extrabold tracking-tight sm:text-5xl">Let&apos;s Reduce Food Waste Together</h1>
            <p className="mt-4 text-base text-forest-100/90">
              Have questions about onboarding your farm, cold-storage warehouse, retail store, or NGO? Send us a message directly—it goes straight to our admin dashboard.
            </p>
          </motion.div>
        </div>
      </section>

      <section className="relative overflow-hidden">
        <AnimatedBackdrop variant="light" />
        <div className="relative z-10 mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-5">
          {/* Contact Form */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="card p-7 sm:p-9 lg:col-span-3"
          >
            <h2 className="text-xl font-bold text-gray-900">Send Us a Message</h2>
            <p className="mt-1 text-sm text-gray-500">All fields are required. We typically respond within one business day.</p>

            {successMsg && (
              <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                <div>
                  <p className="font-semibold">Message Received!</p>
                  <p className="text-xs text-emerald-800 mt-0.5">{successMsg}</p>
                </div>
              </div>
            )}

            {submitError && (
              <div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                {submitError}
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label htmlFor="contact-name" className="label">Full Name *</label>
                  <input
                    id="contact-name"
                    name="name"
                    value={form.name}
                    onChange={handleChange}
                    className={`input-field ${errors.name ? 'border-red-400 focus:border-red-500 focus:ring-red-200' : ''}`}
                    placeholder="Your name"
                  />
                  {errors.name && <p className="mt-1 text-xs font-medium text-red-600">{errors.name}</p>}
                </div>
                <div>
                  <label htmlFor="contact-email" className="label">Email Address *</label>
                  <input
                    id="contact-email"
                    name="email"
                    type="email"
                    value={form.email}
                    onChange={handleChange}
                    className={`input-field ${errors.email ? 'border-red-400 focus:border-red-500 focus:ring-red-200' : ''}`}
                    placeholder="you@example.com"
                  />
                  {errors.email && <p className="mt-1 text-xs font-medium text-red-600">{errors.email}</p>}
                </div>
              </div>

              <div>
                <label htmlFor="contact-subject" className="label">Subject *</label>
                <input
                  id="contact-subject"
                  name="subject"
                  value={form.subject}
                  onChange={handleChange}
                  className={`input-field ${errors.subject ? 'border-red-400 focus:border-red-500 focus:ring-red-200' : ''}`}
                  placeholder="e.g., NGO Partnership, Demo Request, Support"
                />
                {errors.subject && <p className="mt-1 text-xs font-medium text-red-600">{errors.subject}</p>}
              </div>

              <div>
                <label htmlFor="contact-message" className="label">Message *</label>
                <textarea
                  id="contact-message"
                  name="message"
                  rows={5}
                  value={form.message}
                  onChange={handleChange}
                  className={`input-field ${errors.message ? 'border-red-400 focus:border-red-500 focus:ring-red-200' : ''}`}
                  placeholder="Tell us how FreshFlow can help your organization..."
                />
                {errors.message && <p className="mt-1 text-xs font-medium text-red-600">{errors.message}</p>}
              </div>

              <button type="submit" disabled={submitting} className="btn-primary px-6 py-3">
                <Send className="h-4 w-4" />
                {submitting ? 'Sending Message...' : 'Send Message'}
              </button>
            </form>
          </motion.div>

          {/* Contact Details & Socials */}
          <div className="space-y-6 lg:col-span-2">
            <div className="card p-7 space-y-5">
              <h3 className="text-lg font-bold text-gray-900">Contact Information</h3>

              <div className="flex items-start gap-3.5">
                <div
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-forest-100 text-forest-800"
                  role="img"
                  aria-label="Office location pin"
                >
                  <MapPin className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Office Address</div>
                  <address className="not-italic text-sm font-medium leading-relaxed text-gray-900">
                    <a
                      href={OFFICE_MAPS_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="transition hover:text-forest-800 hover:underline"
                    >
                      Shivalik Shilp-2, Near Keshavbaug,
                      <br />
                      Judges Bunglow Road, Opposite ITC Narmada,
                      <br />
                      Suryapooja Block B, Vastrapur,
                      <br />
                      Ahmedabad, Gujarat 380015, India
                    </a>
                  </address>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                  <Mail className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Email</div>
                  <a href="mailto:support@freshflow.in" className="text-sm font-medium text-forest-800 hover:underline">
                    support@freshflow.in
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                  <Phone className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Phone</div>
                  <a href="tel:+919876543210" className="text-sm font-medium text-forest-800 hover:underline">
                    +91 98765 43210
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-forest-100 text-forest-800">
                  <Clock className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Support Hours</div>
                  <p className="text-sm text-gray-700">Mon – Sat: 9:00 AM – 6:30 PM IST</p>
                </div>
              </div>

              <div className="border-t border-gray-100 pt-5">
                <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-3">Connect With Us</div>
                <div className="flex gap-2.5">
                  {[
                    { icon: Github, label: 'GitHub', href: 'https://github.com' },
                    { icon: Linkedin, label: 'LinkedIn', href: 'https://linkedin.com' },
                    { icon: Twitter, label: 'Twitter', href: 'https://twitter.com' },
                    { icon: Globe, label: 'Website', href: '/' },
                  ].map((s) => {
                    const Icon = s.icon;
                    return (
                      <a
                        key={s.label}
                        href={s.href}
                        target={s.href.startsWith('http') ? '_blank' : undefined}
                        rel={s.href.startsWith('http') ? 'noreferrer' : undefined}
                        aria-label={s.label}
                        className="flex h-10 w-10 items-center justify-center rounded-xl border border-gray-200 bg-gray-50 text-gray-700 transition hover:border-forest-700 hover:bg-forest-800 hover:text-white"
                      >
                        <Icon className="h-4 w-4" />
                      </a>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Our Location & Embedded Google Map */}
            <section aria-labelledby="our-location-heading" className="card overflow-hidden">
              <div className="border-b border-gray-100 bg-forest-50/60 px-6 py-4">
                <h3 id="our-location-heading" className="flex items-center gap-2 text-base font-bold text-gray-900">
                  <MapPin className="h-4 w-4 text-forest-800" aria-label="Location pin icon" />
                  Our Location
                </h3>
                <address className="mt-2 not-italic text-xs leading-relaxed text-gray-700 sm:text-sm">
                  <a
                    href={OFFICE_MAPS_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-forest-800 hover:underline"
                  >
                    Shivalik Shilp-2, Near Keshavbaug, Judges Bunglow Road,
                    <br />
                    Opposite ITC Narmada, Suryapooja Block B, Vastrapur,
                    <br />
                    Ahmedabad, Gujarat 380015, India
                  </a>
                </address>
              </div>

              <iframe
                title="FreshFlow office location map"
                src={OFFICE_MAPS_EMBED_URL}
                className="h-64 w-full border-0 sm:h-72"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
              />

              <div className="flex flex-wrap items-center justify-between gap-3 bg-white px-5 py-3.5">
                <a
                  href={OFFICE_MAPS_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-forest-800 hover:underline"
                >
                  Open in Google Maps <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
                <a
                  href={OFFICE_MAPS_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-primary px-4 py-2 text-xs"
                >
                  <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
                  Get Directions
                </a>
              </div>
            </section>
          </div>
        </div>
        </div>
      </section>

      <PublicFooter />
    </div>
  );
}
