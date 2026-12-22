import React, { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Leaf,
  ThermometerSnowflake,
  ShieldAlert,
  Truck,
  Tag,
  HeartHandshake,
  BarChart3,
  ArrowRight,
  CheckCircle2,
  Sprout,
  Warehouse,
  BellRing,
  ChevronDown,
} from 'lucide-react';
import PublicHeader from '../components/PublicHeader';
import PublicFooter from '../components/PublicFooter';
import SeoHead from '../components/SeoHead';
import AnimatedCounter from '../components/AnimatedCounter';

const fadeUp = {
  hidden: { opacity: 0, y: 28 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: 'easeOut' } },
};

const staggerContainer = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.1 } },
};

export default function LandingPage() {
  const location = useLocation();

  // Smooth scroll when navigating to /#features or /#how-it-works from other pages
  useEffect(() => {
    if (location.hash) {
      const id = location.hash.slice(1);
      setTimeout(() => {
        const el = document.getElementById(id);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 150);
    } else {
      window.scrollTo(0, 0);
    }
  }, [location]);

  const workflowSteps = [
    {
      step: '01',
      icon: Sprout,
      title: 'Harvest & Batch Entry',
      desc: 'Suppliers register produce batches with quantity, harvest/expiry dates, safe temperature range, and photo.',
    },
    {
      step: '02',
      icon: Warehouse,
      title: 'Cold Storage & Inspection',
      desc: 'Warehouse managers accept or reject incoming lots, assign storage bays, and monitor simulated sensor telemetry.',
    },
    {
      step: '03',
      icon: Truck,
      title: 'Refrigerated Transit',
      desc: 'Transporters log pickups, delivery delays, and in-transit temperature drift with instant violation alerts.',
    },
    {
      step: '04',
      icon: BellRing,
      title: 'Risk Prediction & Action',
      desc: 'Our engine flags spoilage risk (0–100%) and triggers retailer discount sales or NGO food redistribution.',
    },
  ];

  const features = [
    {
      title: 'Cold-Chain Warehouse Monitoring',
      desc: 'Track safe, monitor, near-expiry, and high-risk stock across cold hubs with simulated IoT temperature streams.',
      image: '/images/cold-storage.jpg',
      alt: 'Modern refrigerated cold-storage warehouse stocked with fresh produce crates',
      icon: ThermometerSnowflake,
    },
    {
      title: 'Refrigerated Fleet & Logistics',
      desc: 'Manage vehicles, drivers, live delivery status, transport delays, and cooling excursion alerts from farm to hub.',
      image: '/images/reefer-truck.jpg',
      alt: 'Modern white refrigerated delivery truck driving along a green tree-lined highway',
      icon: Truck,
    },
    {
      title: 'Smart Spoilage Prevention',
      desc: 'Multi-factor predictive scoring protects delicate berries, leafy greens, fruits, and vegetables before spoilage strikes.',
      image: '/images/smart-produce.jpg',
      alt: 'Chilled fresh strawberries, spinach, grapes, and tomatoes inside ventilated cold-chain crates',
      icon: ShieldAlert,
    },
  ];

  const secondaryCapabilities = [
    { icon: Tag, title: 'Retailer Discount Listings', desc: 'Convert near-expiry batches into dynamic markdown offers and track live order history.' },
    { icon: HeartHandshake, title: 'NGO Food Redistribution', desc: 'Match surplus edible produce with verified NGOs, schedule pickups, and track beneficiaries.' },
    { icon: BarChart3, title: '8 Operational Reports', desc: 'Generate daily stock, expiry, temp violations, wastage, donation, and warehouse performance CSVs.' },
  ];

  const riskBands = [
    { label: 'Safe', range: '0 – 30%', action: 'Normal Sale', desc: 'Optimal freshness & safe cold-chain storage.', bar: 'bg-emerald-500 w-[26%]', ring: 'border-emerald-200 bg-emerald-50/70' },
    { label: 'Monitor', range: '31 – 60%', action: 'Temperature Correction', desc: 'Minor shelf-life aging or mild temp drift.', bar: 'bg-yellow-400 w-[52%]', ring: 'border-yellow-200 bg-yellow-50/70' },
    { label: 'Near Expiry', range: '61 – 80%', action: 'Discount Sale', desc: 'Prioritize retail markdown to recover value.', bar: 'bg-orange-500 w-[76%]', ring: 'border-orange-200 bg-orange-50/70' },
    { label: 'High Risk', range: '81 – 100%', action: 'NGO Donation / Disposal', desc: 'Urgent redistribution to avoid food wastage.', bar: 'bg-red-500 w-[96%]', ring: 'border-red-200 bg-red-50/70' },
  ];

  return (
    <div className="min-h-screen bg-white text-gray-900 overflow-x-hidden">
      <SeoHead
        title="FreshFlow — Cold-Chain Food Spoilage Prediction & Redistribution"
        description="Reduce fruits and vegetables wastage with FreshFlow: real-time cold-chain monitoring, predictive spoilage risk alerts, dynamic retailer discounts, and NGO food donations."
      />

      <PublicHeader transparentOnTop />

      {/* 1. FULL-SCREEN HERO SECTION */}
      <section className="relative flex min-h-screen items-center overflow-hidden bg-forest-950 pt-16">
        {/* Background Photo + Gradient Overlay */}
        <img
          src="/images/hero-produce.jpg"
          alt="Fresh organic fruits and vegetables stored in a cool emerald cold-chain facility"
          className="absolute inset-0 h-full w-full object-cover object-center scale-105 animate-slow-zoom"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-forest-950/92 via-forest-950/75 to-emerald-950/45" />
        <div className="absolute inset-0 bg-gradient-to-t from-forest-950/90 via-transparent to-forest-950/40" />

        {/* Subtle Animated Ambient Shapes */}
        <div className="pointer-events-none absolute -left-24 top-28 h-80 w-80 rounded-full bg-emerald-400/20 blur-3xl animate-float-slow" />
        <div className="pointer-events-none absolute -right-16 bottom-20 h-96 w-96 rounded-full bg-teal-300/15 blur-3xl animate-float-slower" />

        <div className="relative z-10 mx-auto w-full max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.75, ease: 'easeOut' }}
            className="max-w-3xl"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500 text-forest-950 shadow-lg shadow-emerald-500/30">
                <Leaf className="h-6 w-6" />
              </div>
              <span className="text-lg font-extrabold tracking-tight text-emerald-300">
                FreshFlow — Keep Produce Fresh, Zero Waste Left Behind
              </span>
            </div>

            <h1 className="mt-4 text-4xl font-extrabold leading-[1.1] tracking-tight text-white sm:text-5xl lg:text-6xl">
              Predict Food Spoilage Before It Happens.{' '}
              <span className="bg-gradient-to-r from-emerald-300 to-lime-200 bg-clip-text text-transparent">
                Redistribute With Purpose.
              </span>
            </h1>

            <p className="mt-6 max-w-2xl text-base leading-relaxed text-forest-100/90 sm:text-lg">
              FreshFlow connects suppliers, cold-storage warehouses, transporters, retailers, and NGOs
              into one intelligent platform—tracking temperatures, expiry dates, and spoilage risk to turn
              near-expiry produce into discounted sales or community meals.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-4">
              <Link
                to="/about"
                className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-7 py-3.5 text-sm font-semibold text-white backdrop-blur-sm transition hover:bg-white/20"
              >
                Learn About FreshFlow <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </motion.div>
        </div>

        {/* Scroll Indicator */}
        <a
          href="#how-it-works"
          aria-label="Scroll to How FreshFlow Works"
          className="absolute bottom-7 left-1/2 -translate-x-1/2 text-white/70 transition hover:text-emerald-300 animate-bounce"
        >
          <ChevronDown className="h-7 w-7" />
        </a>
      </section>

      {/* 2. SHORT PROJECT INTRO / PROBLEM STRIP */}
      <section className="relative bg-forest-50 py-14 border-b border-forest-100">
        <div className="mx-auto max-w-5xl px-4 text-center sm:px-6">
          <motion.div variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.3 }}>
            <p className="text-xs font-bold uppercase tracking-widest text-emerald-700">Why FreshFlow Exists</p>
            <h2 className="mt-2 text-2xl font-bold text-forest-950 sm:text-3xl">
              Nearly 30–40% of harvested fruits and vegetables are lost before reaching consumers.
            </h2>
            <p className="mx-auto mt-3 max-w-3xl text-sm leading-relaxed text-gray-600 sm:text-base">
              Broken cold chains, unmonitored temperature spikes, and transit delays silently destroy fresh food value.
              FreshFlow replaces guesswork with automated shelf-life visibility, proactive alerts, markdown rescue, and dignified NGO redistribution.
            </p>
          </motion.div>
        </div>
      </section>

      {/* 3. HOW FRESHFLOW WORKS */}
      <section id="how-it-works" className="scroll-mt-20 py-20 sm:py-24 bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <motion.div variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true }} className="text-center">
            <span className="inline-block rounded-full bg-forest-100 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-forest-800">
              End-to-End Workflow
            </span>
            <h2 className="mt-3 text-3xl font-extrabold text-gray-900 sm:text-4xl">How FreshFlow Works</h2>
            <p className="mx-auto mt-3 max-w-2xl text-gray-600">
              Four connected stages protect every batch from farm harvest through cold-chain storage, transit, and redistribution.
            </p>
          </motion.div>

          <motion.div
            variants={staggerContainer}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.2 }}
            className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-4"
          >
            {workflowSteps.map((s) => {
              const Icon = s.icon;
              return (
                <motion.div
                  key={s.step}
                  variants={fadeUp}
                  className="group relative flex flex-col rounded-2xl border border-gray-200 bg-white p-6 shadow-sm transition-all duration-300 hover:-translate-y-1.5 hover:border-emerald-300 hover:shadow-xl"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-forest-100 text-forest-800 transition group-hover:bg-forest-800 group-hover:text-emerald-300">
                      <Icon className="h-6 w-6" />
                    </div>
                    <span className="text-3xl font-black text-forest-100 transition group-hover:text-emerald-200">
                      {s.step}
                    </span>
                  </div>
                  <h3 className="mt-5 text-lg font-bold text-gray-900">{s.title}</h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-gray-600">{s.desc}</p>
                  <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                    Step {s.step} of 04
                  </span>
                </motion.div>
              );
            })}
          </motion.div>
        </div>
      </section>

      {/* 4. FEATURES SECTION WITH IMAGES */}
      <section id="features" className="scroll-mt-20 bg-gray-50 py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <motion.div variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true }} className="text-center">
            <span className="inline-block rounded-full bg-emerald-100 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-emerald-800">
              Platform Capabilities
            </span>
            <h2 className="mt-3 text-3xl font-extrabold text-gray-900 sm:text-4xl">
              Powerful Modules for Every Stakeholder
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-gray-600">
              From cold-hub telemetry to fleet logistics, FreshFlow gives teams the precision tools to cut waste.
            </p>
          </motion.div>

          <motion.div
            variants={staggerContainer}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.15 }}
            className="mt-14 grid gap-8 lg:grid-cols-3"
          >
            {features.map((f) => {
              const Icon = f.icon;
              return (
                <motion.div
                  key={f.title}
                  variants={fadeUp}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1.5 hover:shadow-xl"
                >
                  <div className="relative h-52 overflow-hidden">
                    <img
                      src={f.image}
                      alt={f.alt}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
                      loading="lazy"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-forest-950/70 via-transparent to-transparent" />
                    <div className="absolute bottom-3 left-3 flex h-10 w-10 items-center justify-center rounded-xl bg-white/95 text-forest-800 shadow">
                      <Icon className="h-5 w-5" />
                    </div>
                  </div>
                  <div className="flex flex-1 flex-col p-6">
                    <h3 className="text-lg font-bold text-gray-900">{f.title}</h3>
                    <p className="mt-2 flex-1 text-sm leading-relaxed text-gray-600">{f.desc}</p>
                    <a
                      href="#spoilage-section"
                      className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-forest-800 transition hover:text-emerald-700"
                    >
                      Explore how it prevents spoilage <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                    </a>
                  </div>
                </motion.div>
              );
            })}
          </motion.div>

          {/* Compact Secondary Capability Row (informational — no login redirect) */}
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {secondaryCapabilities.map((c) => {
              const Icon = c.icon;
              return (
                <div
                  key={c.title}
                  className="flex items-start gap-4 rounded-2xl border border-gray-200 bg-white p-5 text-left shadow-sm transition hover:border-emerald-300 hover:shadow-md"
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-forest-50 text-forest-800">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h4 className="font-bold text-gray-900">{c.title}</h4>
                    <p className="mt-1 text-xs leading-relaxed text-gray-600">{c.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. SPOILAGE PREDICTION SECTION */}
      <section id="spoilage-section" className="scroll-mt-20 py-20 sm:py-24 bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-12 lg:grid-cols-2 lg:items-center">
            <motion.div variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true }}>
              <span className="inline-block rounded-full bg-orange-100 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-orange-800">
                Predictive Intelligence
              </span>
              <h2 className="mt-3 text-3xl font-extrabold text-gray-900 sm:text-4xl">
                4-Factor Spoilage Risk Prediction Engine
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-gray-600 sm:text-base">
                Every product batch is continuously scored using a weighted cold-chain model combining
                <strong> expiry countdown (40%)</strong>, <strong>temperature deviation (30%)</strong>,
                <strong> transport delay (15%)</strong>, and <strong>storage duration (15%)</strong>.
              </p>

              <div className="mt-7 space-y-3.5">
                {riskBands.map((band) => (
                  <div key={band.label} className={`rounded-xl border p-4 transition hover:shadow-sm ${band.ring}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-bold text-gray-900">
                      <span>{band.label} ({band.range})</span>
                      <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-gray-700 shadow-sm">
                        {band.action}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-gray-600">{band.desc}</p>
                    <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-white/80">
                      <div className={`h-full rounded-full ${band.bar}`} />
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
              className="relative"
            >
              <div className="overflow-hidden rounded-3xl shadow-2xl ring-1 ring-gray-200">
                <img
                  src="/images/smart-produce.jpg"
                  alt="Fresh produce monitored inside smart refrigerated crates"
                  className="h-[420px] w-full object-cover"
                  loading="lazy"
                />
                <div className="absolute inset-0 rounded-3xl bg-gradient-to-t from-forest-950/80 via-transparent to-transparent" />
                <div className="absolute bottom-6 left-6 right-6 rounded-2xl bg-white/95 p-5 shadow-xl backdrop-blur">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Live Simulation Example</p>
                      <p className="text-base font-bold text-gray-900">Fresh Strawberries • Batch FF-2026-1001</p>
                    </div>
                    <span className="rounded-full bg-red-100 px-3 py-1 text-xs font-extrabold text-red-700">
                      High Risk (86%)
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-gray-600">
                    Recommended Action: <strong className="text-purple-700">NGO Donation</strong> — 1 day to expiry, 5.2°C excursion detected.
                  </p>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* 6. FOOD DONATION & REDISTRIBUTION SECTION */}
      <section className="bg-gradient-to-br from-forest-900 via-forest-800 to-emerald-900 py-20 text-white sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-12 lg:grid-cols-2 lg:items-center">
            <motion.div
              initial={{ opacity: 0, x: -24 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
              className="overflow-hidden rounded-3xl shadow-2xl ring-1 ring-white/15"
            >
              <img
                src="/images/food-donation.jpg"
                alt="NGO volunteers handing boxes of fresh fruits and vegetables to community members"
                className="h-[380px] w-full object-cover transition-transform duration-500 hover:scale-105"
                loading="lazy"
              />
            </motion.div>

            <motion.div variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true }}>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/20 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-emerald-200 ring-1 ring-inset ring-emerald-300/30">
                <HeartHandshake className="h-3.5 w-3.5" /> Social Impact
              </span>
              <h2 className="mt-4 text-3xl font-extrabold leading-tight sm:text-4xl">
                Turning Surplus Produce Into Community Nourishment
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-forest-100/90 sm:text-base">
                When high-risk fruits and vegetables are still safe to eat, FreshFlow instantly alerts verified NGOs.
                Organizations browse available lots, select required quantities, schedule cold-hub pickups, and confirm
                how many families received fresh nutrition.
              </p>

              <ul className="mt-6 space-y-3 text-sm text-emerald-100">
                {[
                  'Direct visibility of edible high-risk & near-expiry stock',
                  'Scheduled warehouse pickups with automated notifications',
                  'Verified distribution tracking & beneficiary impact reports',
                ].map((pt) => (
                  <li key={pt} className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </motion.div>
          </div>
        </div>
      </section>

      {/* 7. ANIMATED STATISTICS SECTION */}
      <section className="bg-white py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-3xl border border-emerald-100 bg-gradient-to-br from-forest-50 via-white to-emerald-50 p-10 shadow-sm sm:p-14">
            <div className="text-center">
              <p className="text-xs font-bold uppercase tracking-widest text-emerald-700">Platform Impact</p>
              <h2 className="mt-2 text-2xl font-extrabold text-gray-900 sm:text-3xl">
                Built for Measurable Sustainability
              </h2>
            </div>

            <div className="mt-10 grid gap-8 text-center sm:grid-cols-2 lg:grid-cols-4">
              {[
                { end: 3950, suffix: ' kg', label: 'Active Cold-Chain Stock Monitored' },
                { end: 6, suffix: ' Roles', label: 'Connected Supply-Chain Stakeholders' },
                { end: 14, suffix: '+ Tables', label: 'Normalized MySQL Schema' },
                { end: 40, suffix: '%', label: 'Target Wastage Reduction Potential' },
              ].map((stat) => (
                <div key={stat.label} className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-gray-100">
                  <div className="text-4xl font-extrabold text-forest-800">
                    <AnimatedCounter end={stat.end} suffix={stat.suffix} />
                  </div>
                  <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-gray-500">{stat.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 8. CALL TO ACTION SECTION */}
      <section className="bg-gray-50 py-20">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <motion.div
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="overflow-hidden rounded-3xl bg-gradient-to-r from-forest-900 to-emerald-700 px-8 py-14 text-center text-white shadow-xl sm:px-14"
          >
            <h2 className="text-3xl font-extrabold sm:text-4xl">Ready to Make Every Harvest Count?</h2>
            <p className="mx-auto mt-4 max-w-2xl text-sm text-forest-100 sm:text-base">
              Sign in with one of six role-based demo accounts or create your own organization profile to start tracking freshness, preventing spoilage, and rescuing surplus produce.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-4">
              <Link
                to="/register"
                className="inline-flex items-center gap-2 rounded-xl bg-white px-7 py-3.5 text-sm font-bold text-forest-900 shadow-lg transition hover:-translate-y-0.5 hover:bg-emerald-50"
              >
                Create Free Account <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/contact"
                className="inline-flex items-center gap-2 rounded-xl border border-white/40 bg-white/10 px-7 py-3.5 text-sm font-semibold text-white transition hover:bg-white/20"
              >
                Contact Our Team
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      <PublicFooter />
    </div>
  );
}
