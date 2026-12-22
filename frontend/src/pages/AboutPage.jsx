import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Target,
  Eye,
  Sprout,
  Warehouse,
  Store,
  HeartHandshake,
  CheckCircle2,
  Code2,
  GraduationCap,
  AlertTriangle,
  ShieldCheck,
  ThermometerSnowflake,
  ClipboardCheck,
  ExternalLink,
} from 'lucide-react';
import PublicHeader from '../components/PublicHeader';
import PublicFooter from '../components/PublicFooter';
import SeoHead from '../components/SeoHead';

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.55, ease: 'easeOut' } },
};

export default function AboutPage() {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const stakeholders = [
    {
      icon: Sprout,
      role: 'Suppliers & Farms',
      desc: 'Log harvest batches quickly with ideal storage temperatures, upload product images, track warehouse acceptance, and inspect delivery status.',
    },
    {
      icon: Warehouse,
      role: 'Warehouse Managers',
      desc: 'Inspect incoming produce, assign cold-storage bays, monitor temperature logs, receive breach alerts, and prioritize near-expiry stock.',
    },
    {
      icon: Store,
      role: 'Retailers',
      desc: 'Discover near-expiry batches, publish targeted percentage discount sales, clear stock profitably, and review full order history.',
    },
    {
      icon: HeartHandshake,
      role: 'NGOs & Charities',
      desc: 'Claim edible high-risk produce before disposal, schedule pickups, confirm distributions, and record community beneficiaries served.',
    },
  ];

  const benefits = [
    'Cuts avoidable post-harvest fruits and vegetables wastage',
    'Early thermal-excursion detection with automated notifications',
    'Transparent 4-factor spoilage risk scoring with clear action guidance',
    'Recovers economic value via structured retailer discount markdowns',
    'Direct, dignified food redistribution pipeline for verified NGOs',
    '8 ready-to-export analytical reports for audit and decision-making',
  ];

  const techStack = [
    { name: 'React.js + Vite', layer: 'Frontend' },
    { name: 'Tailwind CSS', layer: 'UI & Styling' },
    { name: 'Framer Motion', layer: 'Animations' },
    { name: 'Chart.js', layer: 'Data Visualization' },
    { name: 'Node.js + Express', layer: 'REST Backend' },
    { name: 'MySQL 8 (InnoDB)', layer: 'Relational Database' },
    { name: 'JWT + bcrypt', layer: 'Security & RBAC' },
    { name: 'Multer + Validator', layer: 'Uploads & Validation' },
  ];

  return (
    <div className="min-h-screen bg-white text-gray-900">
      <SeoHead
        title="About FreshFlow — Mission, Vision & Technology"
        description="Learn how FreshFlow tackles real-world food wastage by connecting suppliers, cold-storage warehouses, transporters, retailers, and NGOs."
      />
      <PublicHeader />

      {/* Page Hero */}
      <section className="relative mt-16 overflow-hidden bg-gradient-to-br from-forest-950 via-forest-900 to-emerald-800 py-20 text-white sm:mt-[72px] sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="max-w-3xl">
            <span className="inline-block rounded-full bg-emerald-400/20 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-emerald-200 ring-1 ring-inset ring-emerald-300/30">
              About FreshFlow
            </span>
            <h1 className="mt-4 text-4xl font-extrabold tracking-tight sm:text-5xl">
              Building a Smarter, Zero-Waste Cold-Chain Network
            </h1>
            <p className="mt-5 text-base leading-relaxed text-forest-100/90 sm:text-lg">
              FreshFlow is an MCA Software Project-II platform engineered to monitor perishable fruits and vegetables
              from harvest to redistribution—combining predictive spoilage analytics with real-world social impact.
            </p>
          </motion.div>
        </div>
      </section>

      {/* What is FreshFlow + Problem */}
      <section className="py-20">
        <div className="mx-auto grid max-w-7xl gap-12 px-4 sm:px-6 lg:grid-cols-2 lg:items-center lg:px-8">
          <motion.div variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true }}>
            <h2 className="text-3xl font-extrabold text-gray-900">What is FreshFlow?</h2>
            <p className="mt-4 text-sm leading-relaxed text-gray-600 sm:text-base">
              FreshFlow is an end-to-end web application that digitizes every checkpoint of a fresh produce cold chain.
              Using batch-level expiry tracking, simulated cold-storage and transit temperature sensors, and a weighted
              risk calculation engine, FreshFlow empowers stakeholders to intervene <em>before</em> food spoils.
            </p>

            <div className="mt-7 rounded-2xl border border-orange-200 bg-orange-50/70 p-5">
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-orange-600" />
                <div>
                  <h3 className="text-sm font-bold text-orange-950">The Real-World Food-Wastage Problem</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-orange-900/90 sm:text-sm">
                    Millions of tonnes of nutritious fruits and vegetables are wasted every year because of poor temperature
                    visibility, unrecorded transit delays, and lack of coordination between warehouses, retailers, and NGOs.
                    Simultaneously, vulnerable communities face food insecurity. FreshFlow bridges this gap with actionable data.
                  </p>
                </div>
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.55 }}
            className="overflow-hidden rounded-3xl shadow-xl ring-1 ring-gray-200"
          >
            <img
              src="/images/cold-storage.jpg"
              alt="Fresh produce inside a clean refrigerated cold-storage warehouse"
              className="h-[360px] w-full object-cover"
              loading="lazy"
            />
          </motion.div>
        </div>
      </section>

      {/* Vision & Mission */}
      <section className="bg-forest-50 py-16">
        <div className="mx-auto grid max-w-7xl gap-6 px-4 sm:px-6 md:grid-cols-2 lg:px-8">
          <motion.div variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true }} className="card p-8">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-forest-800 text-emerald-300">
              <Eye className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-xl font-bold text-gray-900">Our Vision</h3>
            <p className="mt-2 text-sm leading-relaxed text-gray-600">
              A sustainable, transparent cold-chain ecosystem where no edible fruit or vegetable is discarded due to
              avoidable spoilage or lack of redistribution visibility.
            </p>
          </motion.div>

          <motion.div variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true }} className="card p-8">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-600 text-white">
              <Target className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-xl font-bold text-gray-900">Our Mission</h3>
            <p className="mt-2 text-sm leading-relaxed text-gray-600">
              Equip suppliers, warehouses, transporters, retailers, and NGOs with accessible software that predicts
              spoilage risk early, automates cold-chain alerts, maximizes economic recovery, and fuels community nutrition.
            </p>
          </motion.div>
        </div>
      </section>

      {/* How It Helps Every Stakeholder */}
      <section className="py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h2 className="text-3xl font-extrabold text-gray-900">Who FreshFlow Helps</h2>
            <p className="mx-auto mt-2 max-w-2xl text-gray-600">
              Tailored workflows and role-based permissions ensure every team sees the exact tools they need.
            </p>
          </div>
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {stakeholders.map((s) => {
              const Icon = s.icon;
              return (
                <motion.div
                  key={s.role}
                  variants={fadeUp}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true }}
                  className="card p-6 transition hover:-translate-y-1 hover:shadow-md"
                >
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-base font-bold text-gray-900">{s.role}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-gray-600">{s.desc}</p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Main Benefits + Tech Stack */}
      <section className="bg-gray-50 py-20">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div className="card p-8">
            <h3 className="text-xl font-bold text-gray-900">Key Benefits</h3>
            <ul className="mt-5 space-y-3">
              {benefits.map((b) => (
                <li key={b} className="flex items-start gap-3 text-sm text-gray-700">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                  <span>{b}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="card p-8">
            <h3 className="flex items-center gap-2 text-xl font-bold text-gray-900">
              <Code2 className="h-5 w-5 text-forest-800" /> Technology Used
            </h3>
            <div className="mt-5 grid grid-cols-2 gap-3">
              {techStack.map((t) => (
                <div key={t.name} className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3">
                  <div className="text-sm font-bold text-forest-900">{t.name}</div>
                  <div className="text-xs text-gray-500">{t.layer}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* FSSAI Food-Safety & Cold-Chain Compliance Section */}
      <section id="fssai-compliance" className="scroll-mt-20 border-t border-gray-200 bg-white py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-emerald-800">
              <ShieldCheck className="h-3.5 w-3.5" /> Food Safety Alignment
            </span>
            <h2 className="mt-3 text-3xl font-extrabold text-gray-900">
              FSSAI-Aligned Cold-Chain Compliance
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-gray-600 sm:text-base">
              FreshFlow serves as an internal food-safety monitoring and compliance-support system inspired by India&apos;s
              Food Safety and Standards Authority (FSSAI) regulatory principles—supporting product-specific temperature control,
              hygiene practices, and FEFO inventory discipline.
            </p>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { icon: ThermometerSnowflake, title: 'Temperature Control', desc: 'Monitors every batch against its own safe minimum and maximum temperature range instead of hardcoding a single value.' },
              { icon: ClipboardCheck, title: 'Hygiene Practices', desc: 'Tracks 9-point warehouse hygiene inspections including off-floor storage, chemical separation, pest control, and staff hygiene.' },
              { icon: ShieldCheck, title: 'Cold-Chain Compliance', desc: 'Flags receiving, storage, and transport excursions instantly, logging violations and alerting managers.' },
              { icon: AlertTriangle, title: 'Expiry & FEFO Management', desc: 'First Expire, First Out (FEFO) prioritizes earliest-expiry safe batches and blocks expired or disposal-marked food.' },
              { icon: GraduationCap, title: 'FSSAI Regulatory Role', desc: 'FSSAI sets science-based standards, licensing rules, and hygiene guidelines to ensure safe food supply chains across India.' },
              { icon: CheckCircle2, title: 'Product-Specific Ranges', desc: 'Frozen foods must remain at -18°C or below; fresh fruits & vegetables use their own range; refrigerated animal-origin foods typically require ≤ 4°C.' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="rounded-2xl border border-gray-200 bg-forest-50/40 p-6">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-forest-800 text-emerald-300">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-base font-bold text-gray-900">{item.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-gray-600 sm:text-sm">{item.desc}</p>
                </div>
              );
            })}
          </div>

          {/* Product-Specific Temperature Guide Table */}
          <div className="mt-10 card overflow-hidden">
            <div className="border-b border-gray-200 bg-gray-50 px-5 py-3.5 text-sm font-bold text-gray-900">
              Reference Product-Specific Temperature Categories
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 text-sm">
                <thead className="bg-white">
                  <tr>
                    <th className="table-th">Product Category</th>
                    <th className="table-th">Safe Temperature Guideline</th>
                    <th className="table-th">Handling Rule</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  <tr>
                    <td className="table-td font-semibold">Frozen Food Products</td>
                    <td className="table-td font-bold text-sky-700">-18°C or below</td>
                    <td className="table-td text-xs text-gray-600">Receiving &amp; storage strictly ≤ -18°C; thawed food cannot return to frozen storage without authorized review.</td>
                  </tr>
                  <tr>
                    <td className="table-td font-semibold">Fresh Fruits &amp; Vegetables</td>
                    <td className="table-td font-bold text-emerald-700">Product-specific range</td>
                    <td className="table-td text-xs text-gray-600">Each produce item defines its own min/max (e.g., Strawberries 0–4°C, Mangoes 10–13°C, Bananas 12–15°C).</td>
                  </tr>
                  <tr>
                    <td className="table-td font-semibold">Refrigerated Animal-Origin Food</td>
                    <td className="table-td font-bold text-orange-700">Maximum 4°C (where applicable)</td>
                    <td className="table-td text-xs text-gray-600">Kept separated from raw produce and chemicals inside clean chilled zones.</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Official FSSAI References */}
          <div className="mt-8 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-6">
            <h4 className="text-sm font-bold text-forest-950">Official FSSAI Reference Links</h4>
            <ul className="mt-3 space-y-2 text-xs sm:text-sm">
              <li>
                <a href="https://www.fssai.gov.in/food-law/regulations" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-medium text-forest-800 hover:underline">
                  FSSAI Food Law &amp; Regulations <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </li>
              <li>
                <a href="https://fssai.gov.in/upload/advisories/2024/07/669a5e5daca83direction%20merged.pdf" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-medium text-forest-800 hover:underline">
                  FSSAI Cold-Chain &amp; Food Safety Direction PDF (July 2024) <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </li>
              <li>
                <a href="https://www.fssai.gov.in/docs/food-law/regulations/Comp_Licensing_Registration_Version_III_04_12_2026.pdf" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-medium text-forest-800 hover:underline">
                  FSSAI Licensing &amp; Registration Compendium (Version III) <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </li>
            </ul>
            <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900">
              <strong>Disclaimer:</strong> FreshFlow is an academic software project and does not replace official FSSAI certification, inspection or legal advice.
            </p>
          </div>
        </div>
      </section>

      {/* Project & Team Section */}
      <section className="py-20">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
          <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-forest-100 text-forest-800">
            <GraduationCap className="h-7 w-7" />
          </div>
          <h2 className="mt-4 text-3xl font-extrabold text-gray-900">Project Information</h2>
          <p className="mt-3 text-sm leading-relaxed text-gray-600 sm:text-base">
            <strong>FreshFlow: Cold-Chain Food Spoilage Prediction and Redistribution System</strong> is developed as an
            <strong> MCA Software Project-II</strong> submission demonstrating full-stack architecture, secure role-based
            APIs, relational database design, predictive logic, data visualization, and automated testing.
          </p>
          <div className="mt-8 flex justify-center">
            <Link to="/contact" className="btn-primary px-7 py-3">
              Get in Touch
            </Link>
          </div>
        </div>
      </section>

      <PublicFooter />
    </div>
  );
}
