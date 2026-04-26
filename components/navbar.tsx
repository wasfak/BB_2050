"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { SignInButton, SignUpButton, UserButton, useUser } from "@clerk/nextjs";
import { Menu, X, Zap } from "lucide-react";

const navLinks = [
  { href: "#features", label: "Features" },
  { href: "#pricing", label: "Pricing" },
  { href: "#about", label: "About" },
];

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const { isSignedIn, isLoaded } = useUser();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <nav
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-500 ${
        scrolled
          ? "bg-black backdrop-blur-2xl border-b border-white/8 shadow-2xl shadow-black/20"
          : "bg-transparent"
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 ">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-violet-500/30 group-hover:shadow-violet-500/50 transition-shadow">
              <Zap size={15} className="text-white fill-white" />
            </div>
            <span className="font-semibold text-black text-[15px] tracking-tight">
              Nexus
            </span>
          </Link>

          {/* Desktop nav */}
          <div className="hidden md:flex items-center gap-1 ">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="text-black hover:text-red-500 text-sm font-medium px-4 py-2 rounded-lg hover:bg-white/6 transition-all duration-200"
              >
                {link.label}
              </Link>
            ))}
          </div>

          {/* Desktop auth */}
          <div className="hidden md:flex items-center gap-2">
            {isLoaded && (
              <>
                {isSignedIn ? (
                  <UserButton
                    appearance={{
                      elements: {
                        avatarBox: "w-8 h-8 ring-2 ring-violet-500/30",
                      },
                    }}
                  />
                ) : (
                  <>
                    <SignInButton>
                      <button className="text-black hover:text-white text-sm font-medium px-4 py-2 rounded-lg hover:bg-white/6 transition-all duration-200">
                        Sign in
                      </button>
                    </SignInButton>
                    <SignUpButton>
                      <button className="relative text-sm font-semibold px-4 py-2 rounded-lg bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-lg shadow-violet-500/25 hover:shadow-violet-500/40 hover:from-violet-500 hover:to-indigo-500 transition-all duration-200">
                        Get started
                      </button>
                    </SignUpButton>
                  </>
                )}
              </>
            )}
          </div>

          {/* Mobile menu button */}
          <button
            className="md:hidden w-9 h-9 flex items-center justify-center rounded-lg text-black hover:text-white hover:bg-white/8 transition-all"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="Toggle menu"
          >
            {menuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      <div
        className={`md:hidden overflow-hidden transition-all duration-300 ease-in-out ${
          menuOpen ? "max-h-80 opacity-100" : "max-h-0 opacity-0"
        }`}
      >
        <div className=" backdrop-blur-2xl border-t border-white/8 px-4 py-4 space-y-1">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setMenuOpen(false)}
              className="block text-black hover:text-white text-sm font-medium px-4 py-2.5 rounded-lg hover:bg-white/6 transition-all"
            >
              {link.label}
            </Link>
          ))}
          <div className="pt-3 mt-3 border-t border-white/8 flex flex-col gap-2">
            {isLoaded && (
              <>
                {isSignedIn ? (
                  <div className="px-4 py-2">
                    <UserButton />
                  </div>
                ) : (
                  <>
                    <SignInButton>
                      <button className="w-full text-left text-black hover:text-white text-sm font-medium px-4 py-2.5 rounded-lg hover:bg-white/6 transition-all">
                        Sign in
                      </button>
                    </SignInButton>
                    <SignUpButton>
                      <button className="w-full text-sm font-semibold px-4 py-2.5 rounded-lg bg-gradient-to-r from-violet-600 to-indigo-600 text-white">
                        Get started
                      </button>
                    </SignUpButton>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
