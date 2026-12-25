import { useEffect, useState } from "react";
import {
  SITE,
  SEO,
  COUPON,
  FEATURED,
  SECOND,
  BECOME_SPONSOR_HREF,
  USE_SPONSORED_REL,
  withUtm,
} from "../data/sponsorsConfig";

// Sponsors page for webmcpscan.com.
// React + Tailwind only. No other packages. All text lives in sponsorsConfig.

const REL = USE_SPONSORED_REL ? "sponsored noopener" : "noopener";
const PAGE_URL = SITE.origin + SITE.path;
const couponLive = Boolean(COUPON.code) && !COUPON.code.startsWith("REPLACE");

function track(name: string, detail: Record<string, string>) {
  // Sends an event to Google Analytics only if the site already loads it.
  const w = window as unknown as { gtag?: (...a: unknown[]) => void };
  if (typeof w.gtag === "function") w.gtag("event", name, detail);
}

function upsertMeta(attr: "name" | "property", key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(
    `meta[${attr}="${key}"]`
  );
  const created = !el;
  const previous = el ? el.getAttribute("content") : null;
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
  return () => {
    if (!el) return;
    if (created) el.remove();
    else if (previous !== null) el.setAttribute("content", previous);
  };
}

function useSponsorsHead() {
  useEffect(() => {
    const undo: Array<() => void> = [];
    const oldTitle = document.title;
    document.title = SEO.title;
    undo.push(() => {
      document.title = oldTitle;
    });

    const names: Record<string, string> = {
      description: SEO.description,
      keywords: SEO.keywords.join(", "),
      robots: "index, follow",
      "twitter:card": "summary_large_image",
      "twitter:title": SEO.title,
      "twitter:description": SEO.description,
      "twitter:image": SEO.ogImage,
      "twitter:image:alt": SEO.ogImageAlt,
    };
    const props: Record<string, string> = {
      "og:title": SEO.title,
      "og:description": SEO.description,
      "og:type": "website",
      "og:url": PAGE_URL,
      "og:image": SEO.ogImage,
      "og:image:type": "image/png",
      "og:site_name": SITE.name,
      "og:locale": SEO.locale,
    };
    Object.entries(names).forEach(([k, v]) => undo.push(upsertMeta("name", k, v)));
    Object.entries(props).forEach(([k, v]) =>
      undo.push(upsertMeta("property", k, v))
    );

    let canonical = document.head.querySelector<HTMLLinkElement>(
      'link[rel="canonical"]'
    );
    const oldCanonical = canonical ? canonical.href : null;
    const createdCanonical = !canonical;
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.rel = "canonical";
      document.head.appendChild(canonical);
    }
    canonical.href = PAGE_URL;
    undo.push(() => {
      if (!canonical) return;
      if (createdCanonical) canonical.remove();
      else if (oldCanonical) canonical.href = oldCanonical;
    });

    // Structured data. The coupon code is deliberately left out of it.
    const ld = document.createElement("script");
    ld.type = "application/ld+json";
    ld.id = "sponsors-jsonld";
    ld.textContent = JSON.stringify({
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "WebPage",
          "@id": PAGE_URL + "#webpage",
          url: PAGE_URL,
          name: SEO.title,
          description: SEO.description,
          inLanguage: "en-US",
          isPartOf: { "@type": "WebSite", name: SITE.name, url: SITE.origin + "/" },
          about: { "@id": FEATURED.home + "#organization" },
        },
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: SITE.origin + "/" },
            { "@type": "ListItem", position: 2, name: "Sponsors", item: PAGE_URL },
          ],
        },
        {
          "@type": "Organization",
          "@id": FEATURED.home + "#organization",
          name: FEATURED.name,
          url: FEATURED.home,
          slogan: FEATURED.tagline,
          description: FEATURED.summary,
        },
        {
          "@type": "ItemList",
          name: "WebMCP Scan sponsors",
          itemListElement: [FEATURED, SECOND].map((s, i) => ({
            "@type": "ListItem",
            position: i + 1,
            name: s.name,
            url: s.home,
          })),
        },
        {
          "@type": "Organization",
          "@id": SECOND.home + "#organization",
          name: SECOND.name,
          url: SECOND.home,
          slogan: SECOND.tagline,
          description: SECOND.summary,
          address: { "@type": "PostalAddress", addressLocality: "Dubai", addressCountry: "AE" },
        },
      ],
    });
    document.head.appendChild(ld);
    undo.push(() => ld.remove());

    return () => undo.forEach((fn) => fn());
  }, []);
}

function SponsorLogo({
  src,
  name,
  className,
}: {
  src: string;
  name: string;
  className: string;
}) {
  // Falls back to the sponsor's name if a logo file is missing.
  const [failed, setFailed] = useState(false);
  if (failed) {
    return <span className="text-base font-semibold tracking-tight">{name}</span>;
  }
  return (
    <img
      src={src}
      alt={name + " logo"}
      className={className}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
    />
  );
}

function CouponBox() {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(COUPON.code);
      setCopied(true);
      track("sponsor_coupon_copy", { sponsor: FEATURED.id });
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section
      id="thank-you"
      aria-labelledby="thank-you-title"
      className="mt-10 rounded-2xl border border-[#957fef]/40 bg-[#957fef]/5 p-6 sm:p-8"
    >
      <div className="flex items-start gap-4">
        <img
          src="/sponsors/icons/coupon.svg"
          alt=""
          width={40}
          height={40}
          className="mt-1 h-10 w-10 shrink-0"
        />
        <div>
          <h2
            id="thank-you-title"
            className="text-xl sm:text-2xl font-bold tracking-tight text-zinc-900"
          >
            A thank-you for registering: one full assessment, free
          </h2>
          <p className="mt-2 text-zinc-600">
            Register with {FEATURED.name}, choose any assessment and use this
            code at checkout. Our way of saying thanks for being part of the
            WebMCP Scan community.
          </p>
        </div>
      </div>

      {couponLive ? (
        <div className="mt-6 flex flex-col sm:flex-row sm:items-center gap-3">
          <div
            className="flex-1 rounded-md border-2 border-dashed border-[#957fef] bg-white px-4 py-3 text-center sm:text-left"
            aria-label="Coupon code"
          >
            <span className="font-mono text-lg sm:text-xl font-semibold tracking-widest text-zinc-900 select-all">
              {COUPON.code}
            </span>
          </div>
          <button
            type="button"
            onClick={copy}
            className="rounded-md border border-zinc-300 bg-white px-4 py-3 font-medium text-zinc-900 transition-all hover:border-[#957fef] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#957fef]"
          >
            {copied ? "Copied" : "Copy code"}
          </button>
          <a
            href={withUtm(FEATURED.register, "coupon_register")}
            target="_blank"
            rel={REL}
            onClick={() =>
              track("sponsor_click", { sponsor: FEATURED.id, link: "coupon_register" })
            }
            className="rounded-md bg-[#957fef] px-6 py-3 text-center font-medium text-white shadow-lg transition-all hover:bg-[#712f79] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#712f79] focus-visible:ring-offset-2"
          >
            Register and redeem
          </a>
          <span className="sr-only" role="status" aria-live="polite">
            {copied ? "Coupon code copied" : ""}
          </span>
        </div>
      ) : (
        <p className="mt-6 rounded-md border border-dashed border-zinc-300 bg-white px-4 py-3 text-zinc-600">
          The thank-you code is being activated and will appear here shortly.
        </p>
      )}

      <ol className="mt-6 grid gap-3 sm:grid-cols-3 text-sm text-zinc-700">
        <li className="rounded-md bg-white p-3 border border-zinc-200">
          <span className="font-semibold text-zinc-900">1. Register.</span>{" "}
          Create your free {FEATURED.name} account.
        </li>
        <li className="rounded-md bg-white p-3 border border-zinc-200">
          <span className="font-semibold text-zinc-900">2. Choose.</span> Pick
          the assessment that fits your goal.
        </li>
        <li className="rounded-md bg-white p-3 border border-zinc-200">
          <span className="font-semibold text-zinc-900">3. Redeem.</span> Enter
          the code at checkout.
        </li>
      </ol>

      <ul className="mt-4 space-y-1 text-xs text-zinc-500">
        {COUPON.terms.map((t) => (
          <li key={t}>{t}</li>
        ))}
        {COUPON.expiresText ? <li>{COUPON.expiresText}</li> : null}
      </ul>
    </section>
  );
}

export default function SponsorsPage() {
  useSponsorsHead();

  return (
    <main className="mx-auto max-w-5xl px-4 sm:px-6 py-10 sm:py-14 text-zinc-900">
      <header className="text-center">
        <p className="text-sm font-medium uppercase tracking-widest text-[#712f79]">
          Sponsors
        </p>
        <h1 className="mt-3 text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight leading-tight">
          The sponsors behind{" "}
          <span className="bg-[#957fef] text-white px-2 py-0.5 sm:px-3 sm:py-1 rounded-lg shadow-sm inline-block mt-1">
            WebMCP Scan
          </span>
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-zinc-600">
          These organizations support WebMCP Scan. If one of
          them can help your business, please pay them a visit.
        </p>
      </header>

      <section
        id={FEATURED.id}
        aria-labelledby="featured-title"
        className="mt-10 rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8 shadow-sm"
      >
        <p className="inline-block rounded-full bg-[#957fef]/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-[#712f79]">
          Featured sponsor
        </p>

        <div className="mt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex min-w-0 flex-col items-start gap-3 sm:flex-row sm:items-center sm:gap-4">
            <SponsorLogo
              src={FEATURED.logo}
              name={FEATURED.name}
              className="h-12 w-auto shrink-0 object-contain"
            />
            <div className="min-w-0">
              <h2
                id="featured-title"
                className="text-2xl font-bold tracking-tight"
              >
                {FEATURED.name}
              </h2>
              <p className="text-zinc-600">{FEATURED.tagline}</p>
            </div>
          </div>
          <a
            href={withUtm(FEATURED.home, "featured_visit")}
            target="_blank"
            rel={REL}
            onClick={() =>
              track("sponsor_click", { sponsor: FEATURED.id, link: "featured_visit" })
            }
            className="rounded-md bg-[#957fef] px-6 py-2.5 text-center font-medium text-white shadow-lg transition-all hover:bg-[#712f79] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#712f79] focus-visible:ring-offset-2"
          >
            Visit ITSGovernance.com
          </a>
        </div>

        <p className="mt-6 text-zinc-700 leading-relaxed">{FEATURED.summary}</p>
        <p className="mt-3 text-zinc-700 leading-relaxed">{FEATURED.smbLine}</p>

        <dl className="mt-6 grid grid-cols-3 gap-3 text-center">
          {FEATURED.stats.map((s) => (
            <div key={s.label} className="rounded-lg bg-zinc-50 p-4">
              <dt className="sr-only">{s.label}</dt>
              <dd>
                <span className="block text-2xl sm:text-3xl font-bold text-[#712f79]">
                  {s.value}
                </span>
                <span className="block text-xs sm:text-sm text-zinc-600">
                  {s.label}
                </span>
              </dd>
            </div>
          ))}
        </dl>

        <h3 className="mt-8 text-lg font-semibold">How it works</h3>
        <ol className="mt-3 grid gap-4 sm:grid-cols-3">
          {FEATURED.steps.map((step) => (
            <li
              key={step.title}
              className="rounded-lg border border-zinc-200 p-4"
            >
              <img
                src={step.icon}
                alt=""
                width={32}
                height={32}
                className="h-8 w-8"
                loading="lazy"
              />
              <p className="mt-3 font-semibold">{step.title}</p>
              <p className="mt-1 text-sm text-zinc-600">{step.text}</p>
            </li>
          ))}
        </ol>

        <h3 className="mt-8 text-lg font-semibold">Popular assessment families</h3>
        <ul className="mt-3 flex flex-wrap gap-2">
          {FEATURED.families.map((f) => (
            <li key={f.url}>
              <a
                href={withUtm(f.url, "family_link")}
                target="_blank"
                rel={REL}
                onClick={() =>
                  track("sponsor_click", { sponsor: FEATURED.id, link: f.label })
                }
                className="inline-block rounded-full border border-zinc-300 px-3 py-1.5 text-sm text-zinc-800 transition-all hover:border-[#957fef] hover:text-[#712f79] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#957fef]"
              >
                {f.label}
              </a>
            </li>
          ))}
        </ul>

        <CouponBox />

        <p className="mt-6 text-xs text-zinc-500">{FEATURED.disclosure}</p>
      </section>

      <section
        id={SECOND.id}
        aria-labelledby="second-title"
        className="mt-10 rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8 shadow-sm"
      >
        <p className="inline-block rounded-full bg-zinc-100 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-zinc-700">
          Sponsor
        </p>

        <div className="mt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex min-w-0 flex-col items-start gap-3 sm:flex-row sm:items-center sm:gap-4">
            <div className="flex h-14 shrink-0 items-center rounded-lg bg-zinc-900 px-4 text-white">
              <SponsorLogo
                src={SECOND.logo}
                name={SECOND.name}
                className="h-8 w-auto object-contain"
              />
            </div>
            <div className="min-w-0">
              <h2 id="second-title" className="text-2xl font-bold tracking-tight">
                {SECOND.name}
              </h2>
              <p className="text-zinc-600">{SECOND.tagline}</p>
            </div>
          </div>
          <a
            href={withUtm(SECOND.home, "second_visit")}
            target="_blank"
            rel={REL}
            onClick={() =>
              track("sponsor_click", { sponsor: SECOND.id, link: "second_visit" })
            }
            className="rounded-md bg-[#957fef] px-6 py-2.5 text-center font-medium text-white shadow-lg transition-all hover:bg-[#712f79] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#712f79] focus-visible:ring-offset-2"
          >
            Visit BZB Digital
          </a>
        </div>

        <p className="mt-6 text-zinc-700 leading-relaxed">{SECOND.summary}</p>
        <p className="mt-3 text-zinc-700 leading-relaxed">{SECOND.approach}</p>

        <h3 className="mt-8 text-lg font-semibold">What they do</h3>
        <ul className="mt-3 grid gap-4 sm:grid-cols-3">
          {SECOND.pillars.map((item) => (
            <li key={item.title} className="rounded-lg border border-zinc-200 p-4">
              <img
                src={item.icon}
                alt=""
                width={32}
                height={32}
                className="h-8 w-8"
                loading="lazy"
              />
              <p className="mt-3 font-semibold">{item.title}</p>
              <p className="mt-1 text-sm text-zinc-600">{item.text}</p>
            </li>
          ))}
        </ul>

        <h3 className="mt-8 text-lg font-semibold">AI business tools</h3>
        <ul className="mt-3 flex flex-wrap gap-2">
          {SECOND.products.map((f) => (
            <li key={f.url}>
              <a
                href={withUtm(f.url, "product_link")}
                target="_blank"
                rel={REL}
                onClick={() =>
                  track("sponsor_click", { sponsor: SECOND.id, link: f.label })
                }
                className="inline-block rounded-full border border-zinc-300 px-3 py-1.5 text-sm text-zinc-800 transition-all hover:border-[#957fef] hover:text-[#712f79] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#957fef]"
              >
                {f.label}
              </a>
            </li>
          ))}
        </ul>

        <div className="mt-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-lg bg-zinc-50 p-4">
          <p className="text-sm text-zinc-700">
            Based in {SECOND.location}. Have a business problem AI might solve?
          </p>
          <a
            href={withUtm(SECOND.contact, "second_contact")}
            target="_blank"
            rel={REL}
            onClick={() =>
              track("sponsor_click", { sponsor: SECOND.id, link: "second_contact" })
            }
            className="rounded-md border border-zinc-300 bg-white px-4 py-2 text-center font-medium text-zinc-900 transition-all hover:border-[#957fef] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#957fef]"
          >
            Talk to BZB Digital
          </a>
        </div>
      </section>

      <section className="mt-12 rounded-2xl bg-zinc-50 p-6 sm:p-8 text-center">
        <img
          src="/sponsors/icons/handshake.svg"
          alt=""
          width={40}
          height={40}
          className="mx-auto h-10 w-10"
          loading="lazy"
        />
        <h2 className="mt-3 text-xl font-bold tracking-tight">
          Want to support WebMCP Scan?
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-zinc-600">
          Sponsorship helps keep the scanner free to use. Get in touch to put
          your organization in front of teams preparing their websites for AI
          agents.
        </p>
        <a
          href={BECOME_SPONSOR_HREF}
          className="mt-4 inline-block rounded-md border border-zinc-300 bg-white px-6 py-2.5 font-medium text-zinc-900 transition-all hover:border-[#957fef] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#957fef]"
        >
          Become a sponsor
        </a>
      </section>
    </main>
  );
}
