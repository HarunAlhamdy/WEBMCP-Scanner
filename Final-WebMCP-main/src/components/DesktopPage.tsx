/**
 * Desktop app install page — Windows MSI + macOS zip.
 * Free: GET /api/download-installer?platform=windows|mac
 */

import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  Monitor,
  Check,
  ExternalLink,
  Download,
  Zap,
  Shield,
  Lock,
  Clock,
  Cpu,
  Sparkles,
  Mail,
  Apple,
} from 'lucide-react';

/** Gumroad checkout + sale_id downloads paused for now. */
const GUMROAD_PAUSED = true;

const BUY_URL =
  (import.meta.env.VITE_DESKTOP_BUY_URL as string | undefined) || 'https://gumroad.com/l/webmcp-windows';
const SUPPORT_EMAIL = 'mailto:webmcpscan@gmail.com?subject=webMCP%20Scanner%20Desktop%20Support';
const APP_AVAILABLE = (import.meta.env.VITE_DESKTOP_APP_AVAILABLE as string | undefined) === 'true';
/** Unset or anything except "false" / "0" = free download UI (matches server default). */
const FREE_DOWNLOAD =
  GUMROAD_PAUSED ||
  (import.meta.env.VITE_DESKTOP_FREE_DOWNLOAD !== 'false' &&
    import.meta.env.VITE_DESKTOP_FREE_DOWNLOAD !== '0');

const SHOW_DESKTOP_CTA = FREE_DOWNLOAD || (APP_AVAILABLE && !GUMROAD_PAUSED);

type PlatformInfo = {
  available: boolean;
  platform: string;
  downloadUrl: string;
  fileName: string;
  label: string;
};

type InstallersResponse = {
  windows: PlatformInfo;
  mac: PlatformInfo;
};

function getPaidDownloadUrl(): string | null {
  const params = new URLSearchParams(window.location.search);
  const saleId = params.get('sale_id')?.trim();
  if (!saleId) return null;
  return `/api/download-installer?platform=windows&sale_id=${encodeURIComponent(saleId)}`;
}

const FREE_FEATURES = [
  { title: 'Standard, Advanced & SMART', desc: 'Full desktop scanner — same modes as the web app, with higher local limits.' },
  { title: 'Windows and macOS', desc: 'Native Flutter apps — MSI for Windows, zip/.app for Mac.' },
  { title: 'Free for everyone', desc: 'All features included — no account or license key required.' },
  { title: 'Scheduler & exports', desc: 'Recurring scans, history, PDF/JSON — built in.' },
];

const PAID_FEATURES = [
  { title: 'Standard, Advanced & SMART', desc: 'Same engine as the web scanner, plus AI-powered SMART mode on desktop.' },
  { title: 'Runs natively on Windows', desc: 'No browser tab limits — fast, focused scans on Win 10/11 (64-bit).' },
  { title: 'One-time purchase', desc: '$9 lifetime license for this edition — no subscription.' },
  { title: 'Offline-friendly workflow', desc: 'Queue and review results without keeping a browser open.' },
];

const FREE_STEPS = [
  { n: 1, title: 'Pick your OS', desc: 'Download the Windows MSI or the macOS zip from the buttons above.' },
  { n: 2, title: 'Install', desc: 'Windows: run the MSI wizard. Mac: unzip, move WebMCP Scanner.app to Applications (right-click → Open the first time if unsigned).' },
  { n: 3, title: 'Open & scan', desc: 'Use Standard, Advanced, or SMART locally — no browser quotas.' },
];

const PAID_STEPS = [
  { n: 1, title: 'Buy on Gumroad', desc: 'Secure checkout. You’ll get a receipt and a redirect back here.' },
  { n: 2, title: 'Land on this page', desc: 'We verify your purchase server-side before any file is served.' },
  { n: 3, title: 'Download the installer', desc: 'WebMCP_Scanner_Installer.msi — run it and follow the wizard.' },
];

const easeOut = [0.22, 1, 0.36, 1] as const;

const container = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.07, delayChildren: 0.06 },
  },
};

const item = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 380, damping: 32 } },
};

const viewportOnce = { once: true, margin: '-48px' as const };

const DEFAULT_INSTALLERS: InstallersResponse = {
  windows: {
    available: true,
    platform: 'windows',
    downloadUrl: '/api/download-installer?platform=windows',
    fileName: 'WebMCP_Scanner_Installer.msi',
    label: 'Windows 10/11 (64-bit)',
  },
  mac: {
    available: false,
    platform: 'mac',
    downloadUrl: '/api/download-installer?platform=mac',
    fileName: 'WebMCP_Scanner_macOS.zip',
    label: 'macOS 12+ (Apple Silicon & Intel)',
  },
};

export function DesktopPage() {
  const paidDownloadHref = typeof window !== 'undefined' ? getPaidDownloadUrl() : null;
  const features = FREE_DOWNLOAD ? FREE_FEATURES : PAID_FEATURES;
  const steps = FREE_DOWNLOAD ? FREE_STEPS : PAID_STEPS;
  const [installers, setInstallers] = useState<InstallersResponse>(DEFAULT_INSTALLERS);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/desktop-installers', { credentials: 'omit' });
        if (!res.ok) return;
        const data = (await res.json()) as InstallersResponse;
        if (!cancelled && data?.windows && data?.mac) setInstallers(data);
      } catch {
        /* keep defaults */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="min-h-screen relative bg-white text-zinc-900">
      <div className="relative max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16 lg:py-20">
        <motion.header
          className="relative text-center mb-14 sm:mb-20 rounded-3xl border border-zinc-200 bg-white overflow-hidden px-6 sm:px-10 pt-10 sm:pt-14 pb-10 sm:pb-12"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: easeOut }}
        >
          <div
            className="pointer-events-none absolute inset-0"
            aria-hidden
            style={{
              background:
                'radial-gradient(ellipse 75% 55% at 50% 0%, rgba(149, 127, 239, 0.22), transparent 72%), radial-gradient(ellipse 50% 30% at 100% 35%, rgba(48, 115, 81, 0.06), transparent 70%), radial-gradient(ellipse 40% 22% at 0% 65%, rgba(113, 47, 121, 0.05), transparent 70%)',
            }}
          />
          <div className="relative">
          <motion.div
            className="inline-flex items-center gap-2 rounded-full border border-[#957fef]/25 bg-white/80 backdrop-blur-sm px-4 py-1.5 text-xs font-medium text-[#712f79] shadow-sm mb-6"
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.08, type: 'spring', stiffness: 400, damping: 28 }}
          >
            {FREE_DOWNLOAD ? (
              <>
                <Download className="w-3.5 h-3.5 text-[#957fef]" />
                Free for Windows &amp; Mac
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5 text-[#957fef]" />
                WebMCP Scanner — Desktop
              </>
            )}
          </motion.div>

          <div className="flex justify-center mb-6">
            <motion.div
              className="relative"
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.12, type: 'spring', stiffness: 260, damping: 22 }}
            >
              <div
                className="absolute inset-0 rounded-3xl bg-gradient-to-br from-[#957fef] to-[#712f79] blur-2xl opacity-40 scale-110"
                aria-hidden
              />
              <div className="relative flex items-center justify-center w-20 h-20 sm:w-24 sm:h-24 rounded-3xl bg-gradient-to-br from-[#957fef] to-[#712f79] text-white shadow-xl shadow-[#957fef]/25 ring-1 ring-white/20">
                <Monitor className="w-10 h-10 sm:w-12 sm:h-12" strokeWidth={1.5} />
              </div>
            </motion.div>
          </div>

          <motion.h1
            className="text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-zinc-900 mb-4 max-w-3xl mx-auto leading-[1.1]"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.18, duration: 0.45, ease: easeOut }}
          >
            {FREE_DOWNLOAD ? (
              <>
                WebMCP Scanner{' '}
                <span className="bg-gradient-to-r from-[#957fef] via-[#712f79] to-[#307351] bg-clip-text text-transparent">
                  — free for Windows &amp; Mac
                </span>
              </>
            ) : (
              <>
                Install WebMCP Scanner{' '}
                <span className="bg-gradient-to-r from-[#957fef] via-[#712f79] to-[#307351] bg-clip-text text-transparent">
                  for desktop
                </span>
              </>
            )}
          </motion.h1>

          <motion.p
            className="text-lg sm:text-xl text-zinc-600 max-w-2xl mx-auto leading-relaxed"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.24, duration: 0.45, ease: easeOut }}
          >
            {FREE_DOWNLOAD
              ? 'Download the native app — Standard, Advanced, and SMART scans, scheduling, and exports. No paywall in the app.'
              : 'Professional AI-readiness scans from your desktop — Standard, Advanced, and SMART modes in one native app.'}
          </motion.p>

          <motion.div
            className="mt-8 flex flex-wrap items-center justify-center gap-3 text-xs sm:text-sm text-zinc-500"
            initial="hidden"
            animate="show"
            variants={{
              hidden: {},
              show: { transition: { staggerChildren: 0.06, delayChildren: 0.32 } },
            }}
          >
            {(FREE_DOWNLOAD
              ? [
                  { Icon: Download, text: 'Free download', accent: 'text-[#307351]' },
                  { Icon: Lock, text: 'Rate-limited downloads', accent: 'text-[#957fef]' },
                  { Icon: Clock, text: 'Windows + macOS', accent: 'text-zinc-400' },
                ]
              : [
                  { Icon: Shield, text: 'Gumroad-verified downloads', accent: 'text-[#307351]' },
                  { Icon: Lock, text: 'Rate-limited & signed URLs', accent: 'text-[#957fef]' },
                  { Icon: Clock, text: 'Links expire in 1 hour', accent: 'text-zinc-400' },
                ]
            ).map(({ Icon, text, accent }) => (
              <motion.span
                key={text}
                variants={{
                  hidden: { opacity: 0, y: 8 },
                  show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 400, damping: 30 } },
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/90 border border-zinc-200/80 px-3 py-1.5 shadow-sm"
              >
                <Icon className={`w-3.5 h-3.5 ${accent}`} />
                {text}
              </motion.span>
            ))}
          </motion.div>
          </div>
        </motion.header>

        <motion.div
          variants={container}
          initial="hidden"
          animate="show"
          className="grid lg:grid-cols-3 gap-6 lg:gap-8 mb-14"
        >
          <motion.div
            variants={item}
            className="lg:col-span-2 rounded-3xl border border-zinc-200/80 bg-white/90 backdrop-blur-md shadow-xl shadow-zinc-900/[0.04] overflow-hidden transition-shadow duration-300 hover:shadow-2xl hover:shadow-zinc-900/[0.06]"
          >
            <div className="p-6 sm:p-10">
              {SHOW_DESKTOP_CTA ? (
                FREE_DOWNLOAD ? (
                  <>
                    <div className="mb-8">
                      <p className="text-2xl sm:text-3xl font-bold text-zinc-900">Download for your OS</p>
                      <p className="text-sm text-zinc-500 mt-1">
                        Windows MSI · macOS zip (.app) — free, no account required
                      </p>
                    </div>

                    <ul className="space-y-3 mb-10">
                      {features.map((f, i) => (
                        <motion.li
                          key={f.title}
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: 0.35 + i * 0.06, duration: 0.35, ease: easeOut }}
                          className="flex gap-4 rounded-2xl border border-transparent px-1 py-2 -mx-1 transition-colors hover:border-zinc-100 hover:bg-zinc-50/80"
                        >
                          <motion.span
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#957fef]/10 text-[#957fef]"
                            initial={{ scale: 0.8 }}
                            animate={{ scale: 1 }}
                            transition={{ delay: 0.4 + i * 0.06, type: 'spring', stiffness: 500, damping: 24 }}
                          >
                            <Check className="w-5 h-5" />
                          </motion.span>
                          <div>
                            <p className="font-semibold text-zinc-900">{f.title}</p>
                            <p className="text-sm text-zinc-600 mt-0.5">{f.desc}</p>
                          </div>
                        </motion.li>
                      ))}
                    </ul>

                    <div className="grid sm:grid-cols-2 gap-3">
                      <motion.a
                        href={installers.windows.downloadUrl}
                        className={`group inline-flex flex-col items-start gap-2 rounded-2xl px-5 py-4 text-left shadow-lg ${
                          installers.windows.available
                            ? 'bg-gradient-to-r from-[#957fef] to-[#712f79] text-white shadow-[#957fef]/25'
                            : 'bg-zinc-100 text-zinc-400 cursor-not-allowed pointer-events-none'
                        }`}
                        whileHover={installers.windows.available ? { scale: 1.02 } : undefined}
                        whileTap={installers.windows.available ? { scale: 0.98 } : undefined}
                        transition={{ type: 'spring', stiffness: 450, damping: 28 }}
                        aria-disabled={!installers.windows.available}
                      >
                        <span className="inline-flex items-center gap-2 text-base font-semibold">
                          <Monitor className="w-5 h-5" />
                          Download for Windows
                        </span>
                        <span className={`text-xs ${installers.windows.available ? 'text-white/80' : 'text-zinc-400'}`}>
                          {installers.windows.fileName} · {installers.windows.label}
                        </span>
                      </motion.a>

                      <motion.a
                        href={installers.mac.available ? installers.mac.downloadUrl : undefined}
                        className={`group inline-flex flex-col items-start gap-2 rounded-2xl px-5 py-4 text-left border ${
                          installers.mac.available
                            ? 'border-zinc-200 bg-zinc-900 text-white shadow-lg shadow-zinc-900/20'
                            : 'border-zinc-200 bg-white text-zinc-400'
                        }`}
                        whileHover={installers.mac.available ? { scale: 1.02 } : undefined}
                        whileTap={installers.mac.available ? { scale: 0.98 } : undefined}
                        transition={{ type: 'spring', stiffness: 450, damping: 28 }}
                        aria-disabled={!installers.mac.available}
                        onClick={(e) => {
                          if (!installers.mac.available) e.preventDefault();
                        }}
                      >
                        <span className="inline-flex items-center gap-2 text-base font-semibold">
                          <Apple className="w-5 h-5" />
                          {installers.mac.available ? 'Download for Mac' : 'Mac build uploading…'}
                        </span>
                        <span className={`text-xs ${installers.mac.available ? 'text-white/75' : 'text-zinc-400'}`}>
                          {installers.mac.available
                            ? `${installers.mac.fileName} · ${installers.mac.label}`
                            : 'CI packages the macOS zip — refresh this page shortly'}
                        </span>
                      </motion.a>
                    </div>

                    <motion.a
                      href={SUPPORT_EMAIL}
                      className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-zinc-200 bg-white px-6 py-3 text-sm font-semibold text-zinc-700"
                      whileHover={{ scale: 1.01, backgroundColor: 'rgb(250 250 250)' }}
                      whileTap={{ scale: 0.99 }}
                    >
                      Contact support
                      <Mail className="w-4 h-4" />
                    </motion.a>

                    <p className="mt-4 text-xs text-zinc-500">
                      macOS tip: first launch may require Right-click → Open if Gatekeeper warns (unsigned CI build).
                      Windows: run the MSI and follow the wizard.
                    </p>
                  </>
                ) : (
                  <>
                    <div className="flex flex-wrap items-end gap-3 mb-8">
                      <motion.span
                        className="text-5xl sm:text-6xl font-bold text-zinc-900 tracking-tight"
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ type: 'spring', stiffness: 300, damping: 28 }}
                      >
                          $9
                        </motion.span>
                        <div className="pb-1">
                        <p className="text-sm font-semibold text-zinc-800">one-time</p>
                        <p className="text-xs text-zinc-500">Windows 10/11 · 64-bit · MSI installer</p>
                      </div>
                    </div>

                    <ul className="space-y-3 mb-10">
                      {features.map((f, i) => (
                        <motion.li
                          key={f.title}
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: 0.2 + i * 0.06, duration: 0.35, ease: easeOut }}
                          className="flex gap-4 rounded-2xl border border-transparent px-1 py-2 -mx-1 transition-colors hover:border-zinc-100 hover:bg-zinc-50/80"
                        >
                          <motion.span
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#957fef]/10 text-[#957fef]"
                            initial={{ scale: 0.8 }}
                            animate={{ scale: 1 }}
                            transition={{ delay: 0.25 + i * 0.06, type: 'spring', stiffness: 500, damping: 24 }}
                          >
                            <Check className="w-5 h-5" />
                          </motion.span>
                          <div>
                            <p className="font-semibold text-zinc-900">{f.title}</p>
                            <p className="text-sm text-zinc-600 mt-0.5">{f.desc}</p>
                          </div>
                        </motion.li>
                      ))}
                    </ul>

                    <div className="flex flex-col sm:flex-row gap-3">
                      <motion.a
                        href={BUY_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#957fef] to-[#712f79] px-6 py-4 text-base font-semibold text-white shadow-lg shadow-[#957fef]/25"
                        whileHover={{ scale: 1.02, boxShadow: '0 20px 40px -12px rgba(149, 127, 239, 0.45)' }}
                        whileTap={{ scale: 0.98 }}
                        transition={{ type: 'spring', stiffness: 450, damping: 28 }}
                      >
                        Buy — $9
                        <ExternalLink className="w-4 h-4 opacity-90" />
                      </motion.a>
                      {paidDownloadHref ? (
                        <motion.a
                          href={paidDownloadHref}
                          className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl border-2 border-[#307351] bg-[#307351]/5 px-6 py-4 text-base font-semibold text-[#1f5c3a]"
                          whileHover={{ scale: 1.01, backgroundColor: 'rgba(48, 115, 81, 0.1)' }}
                          whileTap={{ scale: 0.99 }}
                          transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                        >
                          <Download className="w-5 h-5" />
                          Download
                        </motion.a>
                      ) : null}
                    </div>

                    {!paidDownloadHref ? (
                      <p className="mt-4 text-sm text-zinc-500 text-center sm:text-left">
                        After checkout, Gumroad sends you back here with a secure link — then the download button appears.
                      </p>
                    ) : (
                      <p className="mt-4 text-xs text-zinc-500">
                        File:{' '}
                        <code className="rounded bg-zinc-100 px-1.5 py-0.5 text-zinc-700">WebMCP_Scanner_Installer.msi</code>
                        {' · '}
                        If the download doesn’t start, check that pop-ups aren’t blocked.
                      </p>
                    )}
                  </>
                )
              ) : (
                <div className="text-center py-4">
                  <motion.div
                    initial={{ scale: 0.9, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 320, damping: 22 }}
                  >
                    <Zap className="w-12 h-12 text-amber-500 mx-auto mb-4" />
                  </motion.div>
                  <p className="text-xl font-semibold text-zinc-900 mb-2">Desktop installer almost here</p>
                  <p className="text-zinc-600 mb-8 max-w-md mx-auto">
                    Enable <code className="text-sm bg-zinc-100 px-1 rounded">VITE_DESKTOP_FREE_DOWNLOAD</code> (default free) or{' '}
                    <code className="text-sm bg-zinc-100 px-1 rounded">VITE_DESKTOP_APP_AVAILABLE=true</code> when the installer is ready.
                  </p>
                  <motion.a
                    href={SUPPORT_EMAIL}
                    className="inline-flex items-center gap-2 rounded-2xl bg-[#957fef] px-6 py-3 font-semibold text-white hover:bg-[#712f79] transition-colors"
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.98 }}
                  >
                    Contact support
                    <Mail className="w-4 h-4" />
                  </motion.a>
                </div>
              )}
            </div>
          </motion.div>

          <motion.div variants={item} className="space-y-6">
            <motion.div
              className="rounded-3xl border border-zinc-200/80 bg-white/90 p-6 shadow-lg shadow-zinc-900/[0.03] transition-all duration-300 hover:border-zinc-200 hover:shadow-md"
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={viewportOnce}
              transition={{ duration: 0.4, ease: easeOut }}
            >
              <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-400 mb-4 flex items-center gap-2">
                <Cpu className="w-4 h-4" />
                System requirements
              </h2>
              <ul className="space-y-3 text-sm text-zinc-700">
                <li className="flex justify-between gap-2 border-b border-zinc-100 pb-2">
                  <span className="text-zinc-500">Windows</span>
                  <span className="font-medium text-right">10 / 11 (64-bit) · MSI</span>
                </li>
                <li className="flex justify-between gap-2 border-b border-zinc-100 pb-2">
                  <span className="text-zinc-500">macOS</span>
                  <span className="font-medium text-right">12+ · Apple Silicon &amp; Intel</span>
                </li>
                <li className="flex justify-between gap-2">
                  <span className="text-zinc-500">Network</span>
                  <span className="font-medium text-right">Required for scans</span>
                </li>
              </ul>
            </motion.div>

            <motion.div
              className="rounded-3xl border border-[#957fef]/20 bg-gradient-to-br from-[#957fef]/[0.07] to-transparent p-6 transition-all duration-300 hover:border-[#957fef]/30 hover:from-[#957fef]/[0.09]"
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={viewportOnce}
              transition={{ duration: 0.4, delay: 0.06, ease: easeOut }}
            >
              <h2 className="font-semibold text-zinc-900 mb-2 flex items-center gap-2">
                <Shield className="w-4 h-4 text-[#957fef]" />
                {FREE_DOWNLOAD ? 'Why rate-limited downloads?' : 'Why we verify every download'}
              </h2>
              <p className="text-sm text-zinc-600 leading-relaxed">
                {FREE_DOWNLOAD
                  ? 'We rate-limit by IP so bots can’t hammer bandwidth or hotlink the installers.'
                  : 'We confirm your purchase with Gumroad before generating a time-limited link. That cuts down on hotlinking, bots, and abuse — so the product stays fair for paying customers.'}
              </p>
            </motion.div>
          </motion.div>
        </motion.div>

        <motion.section
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={viewportOnce}
          transition={{ duration: 0.5, ease: easeOut }}
          className="mb-14"
        >
          <h2 className="text-center text-sm font-bold uppercase tracking-wider text-zinc-400 mb-10">
            {FREE_DOWNLOAD ? 'Get started in 3 steps' : 'How installation works'}
          </h2>
          <div className="relative grid md:grid-cols-3 gap-6 sm:gap-8">
            <div
              className="pointer-events-none absolute top-7 left-[16%] right-[16%] hidden md:block h-px bg-gradient-to-r from-transparent via-zinc-200 to-transparent"
              aria-hidden
            />
            {steps.map((s, i) => (
              <motion.div
                key={s.n}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={viewportOnce}
                transition={{ duration: 0.4, delay: i * 0.1, ease: easeOut }}
                whileHover={{ y: -3, transition: { type: 'spring', stiffness: 400, damping: 25 } }}
                className="relative rounded-2xl border border-zinc-200/90 bg-white/90 backdrop-blur-sm p-6 shadow-sm transition-shadow duration-300 hover:shadow-lg hover:border-zinc-200"
              >
                <motion.span
                  className="absolute -top-3 left-6 flex h-9 w-9 items-center justify-center rounded-full bg-zinc-900 text-sm font-bold text-white shadow-md ring-4 ring-zinc-50"
                  initial={{ scale: 0 }}
                  whileInView={{ scale: 1 }}
                  viewport={viewportOnce}
                  transition={{ type: 'spring', stiffness: 400, damping: 22, delay: 0.05 + i * 0.1 }}
                >
                  {s.n}
                </motion.span>
                <h3 className="mt-5 font-semibold text-zinc-900 mb-2 pr-2">{s.title}</h3>
                <p className="text-sm text-zinc-600 leading-relaxed">{s.desc}</p>
              </motion.div>
            ))}
          </div>
        </motion.section>

        {SHOW_DESKTOP_CTA && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={viewportOnce}
            transition={{ duration: 0.45, ease: easeOut }}
            className="rounded-3xl border border-zinc-200 bg-white/95 p-6 sm:p-8 shadow-inner transition-shadow duration-300 hover:shadow-md"
          >
            <h2 className="text-lg font-bold text-zinc-900 mb-6 text-center">Web vs desktop</h2>
            <p className="text-center text-sm text-zinc-500 mb-6 max-w-xl mx-auto">
              The free web scanner includes Standard, Advanced, and SMART. The desktop apps add offline-friendly workflows,
              benchmarking, exports, and automation on Windows and Mac.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[340px]">
                <thead>
                  <tr className="border-b border-zinc-200">
                    <th className="text-left py-3 px-2 font-semibold text-zinc-700">Feature</th>
                    <th className="text-center py-3 px-2 font-semibold text-zinc-500">Free web</th>
                    <th className="text-center py-3 px-2 font-semibold text-[#957fef]">Desktop</th>
                  </tr>
                </thead>
                <tbody className="text-zinc-700">
                  {[
                    ['Standard scan', '✓', '✓'],
                    ['Advanced scan (auth headers, deeper checks)', '✓', '✓'],
                    ['SMART scan (AI recommendations)', '✓', '✓'],
                    ['Site benchmarking & comparison charts', '—', '✓'],
                    ['Scheduled / recurring scans', '—', '✓'],
                    ['Export reports (PDF, JSON, HTML, CSV, text)', '—', '✓'],
                    ['SMART & full-scan history saved locally', '—', '✓'],
                    ['Folder / file & API-spec scanning', '—', '✓'],
                    ['Higher local scan limits (no browser caps)', '—', '✓'],
                    ['Windows + macOS native apps', '—', '✓'],
                  ].map(([a, b, c], row) => (
                    <motion.tr
                      key={String(a)}
                      initial={{ opacity: 0, x: -6 }}
                      whileInView={{ opacity: 1, x: 0 }}
                      viewport={viewportOnce}
                      transition={{ duration: 0.3, delay: row * 0.05, ease: easeOut }}
                      className="border-b border-zinc-100 last:border-0"
                    >
                      <td className="py-2.5 px-2">{a}</td>
                      <td className="text-center py-2.5 text-zinc-500">{b}</td>
                      <td className="text-center py-2.5 font-medium text-zinc-800">{c}</td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
