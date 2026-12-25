// Sponsors page content and settings for webmcpscan.com.
// Everything a non-developer may want to change lives in this one file.

export const SITE = {
  name: "WebMCP Scan",
  origin: "https://webmcpscan.com",
  path: "/sponsors",
};

// Tracking tags added to every outbound sponsor link.
// They contain no personal data, only where the click came from.
const UTM = {
  utm_source: "webmcpscan",
  utm_medium: "sponsors_page",
  utm_campaign: "sponsor_thank_you",
};

export function withUtm(url: string, content: string): string {
  const u = new URL(url);
  Object.entries({ ...UTM, utm_content: content }).forEach(([k, v]) =>
    u.searchParams.set(k, v)
  );
  return u.toString();
}

// true  -> sponsor links carry rel="sponsored" (Google's rule for paid or
//          sponsorship links).
// false -> ordinary links. Only use this if no sponsor paid or traded for
//          placement. See README, section 6.
export const USE_SPONSORED_REL = true;

export const COUPON = {
  // The live voucher code, shown exactly as typed. It must match the voucher
  // in the ITSGovernance portal, capitals included. To switch the coupon off,
  // set this to "REPLACE-WITH-REAL-CODE": the page then prints no code.
  code: "Welcome26",
  // Shown to visitors exactly as written. Keep it short. Empty string hides it.
  expiresText: "",
  terms: [
    "One free full assessment per new ITSGovernance account.",
    "Enter the code at checkout. No credit card is needed for the free assessment.",
    "The code cannot be combined with other offers or exchanged for cash.",
  ],
};

export const FEATURED = {
  id: "itsgovernance",
  name: "ITSGovernance",
  tagline: "Assess. Track. Improve.",
  logo: "/sponsors/itsgovernance-logo.png", // already on the site
  home: "https://itsgovernance.com/",
  register: "https://assessment.itsgovernance.com/register",
  summary:
    "ITSGovernance is a platform of guided self-assessments for IT, cybersecurity, risk, AI, HR, finance and procurement. You answer the right questions at your own pace and see where your organization stands, with a clear starting point for improvement.",
  smbLine:
    "Built for teams without a consulting budget: small and mid-sized businesses, IT managers, managed service providers and advisors across the United States and Canada can run the same structured assessment a consulting engagement would start with.",
  stats: [
    { value: "128", label: "maturity assessments" },
    { value: "15", label: "assessment families" },
    { value: "Free", label: "to get started" },
  ],
  steps: [
    {
      icon: "/sponsors/icons/choose.svg",
      title: "Choose an assessment",
      text: "Pick the one that matches your goal, from cybersecurity to AI governance.",
    },
    {
      icon: "/sponsors/icons/answer.svg",
      title: "Answer at your own pace",
      text: "A self-paced online questionnaire. Save your progress and come back.",
    },
    {
      icon: "/sponsors/icons/report.svg",
      title: "See where you stand",
      text: "Maturity scores, charts and an executive summary you can share.",
    },
  ],
  families: [
    {
      label: "Cybersecurity (NIST CSF 2.0)",
      url: "https://itsgovernance.com/maturity-assessments/cybersecurity",
    },
    {
      label: "AI governance (NIST AI RMF)",
      url: "https://itsgovernance.com/maturity-assessments/ai-governance",
    },
    {
      label: "IT service management",
      url: "https://itsgovernance.com/maturity-assessments/it-service-management",
    },
    {
      label: "IT governance and strategy",
      url: "https://itsgovernance.com/maturity-assessments/it-governance",
    },
    {
      label: "Data management and privacy",
      url: "https://itsgovernance.com/maturity-assessments/data-privacy",
    },
    {
      label: "Finance",
      url: "https://itsgovernance.com/maturity-assessments/finance",
    },
    {
      label: "HR and people",
      url: "https://itsgovernance.com/maturity-assessments/hr-people",
    },
    {
      label: "Procurement and supply chain",
      url: "https://itsgovernance.com/maturity-assessments/procurement-supply-chain",
    },
  ],
  disclosure:
    "Disclosure: ITSGovernance and WebMCP Scan share a founder.",
};

// Second sponsor. Details taken from bzbdigital.ai on 25 December 2026.
// bzbdigital.com redirects to bzbdigital.ai, so links go straight there.
export const SECOND = {
  id: "bzb-digital",
  name: "BZB Digital",
  tagline: "Applied AI for Better Business",
  logo: "/bzb-logo-long.png", // already on the site; shown on a dark tile
  home: "https://bzbdigital.ai/",
  contact: "https://bzbdigital.ai/contact",
  location: "Dubai, UAE",
  summary:
    "BZB Digital is an AI consulting and digital agency based in Dubai. It helps businesses turn AI from an idea into practical tools and working processes, combining consulting, creative work and technology.",
  approach:
    "Its approach is business-first: start from your goals and day-to-day challenges, use AI only where it gives a real advantage, and stay involved from the first assessment through to build, integration and ongoing support.",
  pillars: [
    {
      icon: "/sponsors/icons/consulting.svg",
      title: "Consulting",
      text: "AI, management, marketing, communications, branding and technical consulting.",
    },
    {
      icon: "/sponsors/icons/solutions.svg",
      title: "Solutions",
      text: "Brand and identity, creative production, marketing, websites and apps, AI and business automation.",
    },
    {
      icon: "/sponsors/icons/products.svg",
      title: "Products",
      text: "A family of AI business tools for sales, proposals, teamwork, HR and accounting.",
    },
  ],
  products: [
    { label: "BZB Easy AI CRM", url: "https://bzbdigital.ai/products/bzb-crm" },
    { label: "BZB Proposal Generator", url: "https://bzbdigital.ai/products/bzb-proposal-generator" },
    { label: "BZB AI Brain", url: "https://bzbdigital.ai/products/bzb-ai-brain" },
    { label: "BZB Team Workroom", url: "https://bzbdigital.ai/products/bzb-team-workroom" },
    { label: "BZB Website Builder", url: "https://bzbdigital.ai/products/bzb-website-builder" },
    { label: "BZB HR Assistant AI", url: "https://bzbdigital.ai/products/bzb-hr" },
    { label: "BZB AI Accounting", url: "https://bzbdigital.ai/products/bzb-ai-accounting" },
    { label: "All products", url: "https://bzbdigital.ai/products" },
  ],
};

// Where "Become a sponsor" points. CONFIRM the contact route on the site.
export const BECOME_SPONSOR_HREF = "/contact";

export const SEO = {
  title: "Sponsors | WebMCP Scan - Free IT and AI Maturity Assessment for Small Business",
  description:
    "Meet the sponsors behind WebMCP Scan: ITSGovernance, 128 guided self-assessments for IT, cybersecurity and AI, with one full assessment free, and BZB Digital, applied AI consulting.",
  keywords: [
    "WebMCP Scan sponsors",
    "ITSGovernance",
    "IT maturity assessment",
    "small business IT assessment",
    "SMB cybersecurity self-assessment",
    "NIST CSF 2.0 self-assessment",
    "AI readiness assessment for small business",
    "AI governance assessment",
    "NIST AI RMF assessment",
    "IT governance self-assessment",
    "ITSM maturity assessment",
    "data governance maturity assessment",
    "free maturity assessment",
    "MSP client assessment tool",
    "BZB Digital",
    "AI consulting for small business",
    "business automation",
    "AI CRM for small business",
    "mid-sized business technology assessment",
    "United States",
    "Canada",
  ],
  ogImage: "https://webmcpscan.com/sponsors/og-sponsors.png",
  ogImageAlt: "WebMCP Scan sponsors: ITSGovernance and BZB Digital",
  locale: "en_US",
};
