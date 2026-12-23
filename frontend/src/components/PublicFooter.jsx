import React from 'react';
import { Link } from 'react-router-dom';
import { Leaf, Mail, Phone, MapPin, Github, Linkedin, Twitter, Globe } from 'lucide-react';

const OFFICE_MAPS_URL =
  'https://www.google.com/maps/search/?api=1&query=Shivalik+Shilp-2,+Near+Keshavbaug,+Judges+Bunglow+Road,+Opposite+ITC+Narmada,+Suryapooja+Block+B,+Vastrapur,+Ahmedabad,+Gujarat+380015';

export default function PublicFooter() {
  return (
    <footer className="bg-forest-950 text-forest-100">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-3">
          {/* Brand */}
          <div className="space-y-4">
            <Link to="/" className="inline-flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500 text-forest-950 shadow">
                <Leaf className="h-5 w-5" />
              </div>
              <span className="text-lg font-extrabold text-white">FreshFlow</span>
            </Link>
            <p className="text-sm leading-relaxed text-forest-200/80">
              Reducing fruits and vegetables wastage through real-time cold-chain monitoring, predictive spoilage risk alerts, dynamic retail discounts, and NGO redistribution.
            </p>
            <div className="flex items-center gap-3 pt-1">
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
                    className="flex h-9 w-9 items-center justify-center rounded-lg bg-forest-900 text-forest-200 transition hover:bg-emerald-500 hover:text-forest-950"
                  >
                    <Icon className="h-4 w-4" />
                  </a>
                );
              })}
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="text-sm font-bold uppercase tracking-wider text-white">Navigation</h4>
            <ul className="mt-4 space-y-2.5 text-sm text-forest-200/85">
              <li><Link to="/" className="hover:text-emerald-300 transition">Home</Link></li>
              <li><Link to="/about" className="hover:text-emerald-300 transition">About FreshFlow</Link></li>
              <li><Link to="/scan" className="hover:text-emerald-300 transition">AI Produce Scanner</Link></li>
              <li><a href="/#features" className="hover:text-emerald-300 transition">Features</a></li>
              <li><a href="/#how-it-works" className="hover:text-emerald-300 transition">How It Works</a></li>
              <li><Link to="/contact" className="hover:text-emerald-300 transition">Contact Us</Link></li>
            </ul>
          </div>

          {/* Our Location & Contact Info */}
          <div>
            <h4 className="text-sm font-bold uppercase tracking-wider text-white">Our Location</h4>
            <ul className="mt-4 space-y-3 text-sm text-forest-200/85">
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-label="Office location pin" />
                <address className="not-italic leading-relaxed">
                  <a
                    href={OFFICE_MAPS_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="transition hover:text-emerald-300 hover:underline"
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
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                <div className="flex flex-col gap-1">
                  <a href="mailto:support@freshflow.in" className="hover:text-emerald-300 transition">support@freshflow.in</a>
                  <a href="mailto:officialworker28@gmail.com" className="hover:text-emerald-300 transition">officialworker28@gmail.com</a>
                </div>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                <a href="tel:+919876543210" className="hover:text-emerald-300 transition">+91 98765 43210</a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 border-t border-forest-800/80 pt-6 text-center text-xs text-forest-300/80">
          <p>© {new Date().getFullYear()} FreshFlow — Cold-Chain Food Spoilage Prediction &amp; Redistribution System.</p>
        </div>
      </div>
    </footer>
  );
}
