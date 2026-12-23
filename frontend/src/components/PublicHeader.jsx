import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Leaf, Menu, X, ArrowRight } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import ThemeToggle from './ThemeToggle';

export default function PublicHeader({ transparentOnTop = false }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const isTransparent = transparentOnTop && !scrolled && !menuOpen;

  const handleSectionLink = (e, sectionId) => {
    e.preventDefault();
    setMenuOpen(false);
    if (location.pathname === '/') {
      const el = document.getElementById(sectionId);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      navigate(`/#${sectionId}`);
    }
  };

  const navLinkCls = isTransparent
    ? 'text-white/90 hover:text-emerald-300'
    : 'text-gray-700 hover:text-forest-800';

  const activeCls = isTransparent ? 'text-emerald-300 font-semibold' : 'text-forest-800 font-semibold';

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 transition-all duration-300 ${
        isTransparent
          ? 'bg-forest-950/25 backdrop-blur-sm border-b border-white/10'
          : 'bg-white/95 backdrop-blur-md shadow-sm border-b border-gray-200/80'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:h-[72px] sm:px-6 lg:px-8">
        {/* Brand */}
        <Link to="/" className="flex items-center gap-2.5 group" onClick={() => setMenuOpen(false)}>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-forest-800 to-emerald-600 text-white shadow-md transition-transform group-hover:scale-105">
            <Leaf className="h-5 w-5" />
          </div>
          <span className={`text-lg font-extrabold leading-none tracking-tight ${isTransparent ? 'text-white' : 'text-forest-900'}`}>
            FreshFlow
          </span>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-7 text-sm font-medium md:flex" aria-label="Primary navigation">
          <Link to="/" className={`transition ${location.pathname === '/' ? activeCls : navLinkCls}`}>
            Home
          </Link>
          <Link to="/about" className={`transition ${location.pathname === '/about' ? activeCls : navLinkCls}`}>
            About
          </Link>
          <Link to="/scan" className={`transition ${location.pathname === '/scan' ? activeCls : navLinkCls}`}>
            AI Scanner
          </Link>
          <a href="/#features" onClick={(e) => handleSectionLink(e, 'features')} className={`transition ${navLinkCls}`}>
            Features
          </a>
          <a href="/#how-it-works" onClick={(e) => handleSectionLink(e, 'how-it-works')} className={`transition ${navLinkCls}`}>
            How It Works
          </a>
          <Link to="/contact" className={`transition ${location.pathname === '/contact' ? activeCls : navLinkCls}`}>
            Contact
          </Link>
        </nav>

        {/* Auth Actions */}
        <div className="flex items-center gap-2.5">
          <ThemeToggle />
          <div className="hidden items-center gap-2.5 md:flex">
          <Link
            to="/login"
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              isTransparent
                ? 'text-white ring-1 ring-inset ring-white/30 hover:bg-white/10'
                : 'text-forest-800 hover:bg-forest-50'
            }`}
          >
            Login
          </Link>
          <Link
            to="/register"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 hover:shadow"
          >
            Register <ArrowRight className="h-4 w-4" />
          </Link>
          </div>
        </div>

        {/* Mobile Hamburger */}
        <button
          type="button"
          onClick={() => setMenuOpen((o) => !o)}
          className={`inline-flex items-center justify-center rounded-lg p-2 md:hidden ${
            isTransparent ? 'text-white hover:bg-white/10' : 'text-gray-700 hover:bg-gray-100'
          }`}
          aria-label="Toggle navigation menu"
          aria-expanded={menuOpen}
        >
          {menuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {/* Mobile Dropdown */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="border-t border-gray-200 bg-white px-4 pb-5 pt-3 shadow-lg md:hidden"
          >
            <nav className="flex flex-col space-y-1 text-sm font-medium text-gray-800">
              <Link to="/" onClick={() => setMenuOpen(false)} className="rounded-lg px-3 py-2.5 hover:bg-forest-50">
                Home
              </Link>
              <Link to="/about" onClick={() => setMenuOpen(false)} className="rounded-lg px-3 py-2.5 hover:bg-forest-50">
                About
              </Link>
              <Link to="/scan" onClick={() => setMenuOpen(false)} className="rounded-lg px-3 py-2.5 hover:bg-forest-50">
                AI Scanner
              </Link>
              <a href="/#features" onClick={(e) => handleSectionLink(e, 'features')} className="rounded-lg px-3 py-2.5 hover:bg-forest-50">
                Features
              </a>
              <a href="/#how-it-works" onClick={(e) => handleSectionLink(e, 'how-it-works')} className="rounded-lg px-3 py-2.5 hover:bg-forest-50">
                How It Works
              </a>
              <Link to="/contact" onClick={() => setMenuOpen(false)} className="rounded-lg px-3 py-2.5 hover:bg-forest-50">
                Contact
              </Link>
            </nav>
            <div className="mt-4 flex flex-col gap-2 border-t border-gray-100 pt-4">
              <Link to="/login" onClick={() => setMenuOpen(false)} className="btn-secondary w-full justify-center">
                Login
              </Link>
              <Link to="/register" onClick={() => setMenuOpen(false)} className="btn-accent w-full justify-center">
                Register
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
