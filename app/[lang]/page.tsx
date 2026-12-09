import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Hero } from "@/components/home/Hero";
import { ImpactStats } from "@/components/home/ImpactStats";
import { MembershipBanner } from "@/components/home/MembershipBanner";
import { ServiceCards } from "@/components/home/ServiceCards";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { siteConfig } from "@/lib/site-config";
import styles from "./home.module.css";

const ALT_NAMES = ["TDSP", "tdspafrica", "TDSP Africa", "Today's Development and Skills Promotion", "Today's Development and Skills Promotion Organization"];

/** Home page search signals: the English page is the main address (x-default), with both languages declared. */
export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const { meta } = getDictionary(lang);
  return {
    title: { absolute: `TDSP | ${meta.orgName.replace(/ \(TDSP\)$/, "")}` },
    description: meta.description,
    keywords: ALT_NAMES,
    alternates: {
      canonical: `/${lang}`,
      languages: { en: "/en", sw: "/sw", "x-default": "/en" },
    },
  };
}

export default async function HomePage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const { home } = getDictionary(lang);

  const steps = [
    { key: "register", ...home.steps.register },
    { key: "pay", ...home.steps.pay },
    { key: "receipt", ...home.steps.receipt },
    { key: "approval", ...home.steps.approval },
  ];

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${siteConfig.url}/#organization`,
        name: "Today's Development and Skills Promotion Organization",
        alternateName: ALT_NAMES,
        url: `${siteConfig.url}/en`,
        logo: `${siteConfig.url}/tdsp-logo.png`,
        email: siteConfig.email,
        telephone: siteConfig.phones.map((p) => p.tel),
      },
      {
        "@type": "WebSite",
        "@id": `${siteConfig.url}/#website`,
        name: "TDSP",
        alternateName: ALT_NAMES,
        url: `${siteConfig.url}/en`,
        inLanguage: ["en", "sw"],
        publisher: { "@id": `${siteConfig.url}/#organization` },
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <Hero lang={lang} dict={home.hero} />
      <ImpactStats dict={home.stats} />
      <ServiceCards lang={lang} dict={home.services} />
      <MembershipBanner lang={lang} dict={home.banner} />

      <section className="containerWide" aria-labelledby="steps-title">
        <h2 id="steps-title">{home.stepsTitle}</h2>
        <ol className={styles.steps}>
          {steps.map((step, i) => (
            <li key={step.key} className={styles.step}>
              <span className={styles.stepNumber} aria-hidden="true">
                {i + 1}
              </span>
              <div>
                <strong>{step.title}</strong>
                <p>{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
