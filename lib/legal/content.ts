import type { Locale } from "@/lib/i18n/config";

/**
 * The Privacy Policy and the Terms and Conditions, in both languages (written 9 Dec 2026 from Ecky's instructions).
 * Not yet approved by TDSP's leadership: see docs/markdown-files/15-content-approvals-needed.md section N.
 * Rules kept here: no invented legal identity, registration number, address or contact details (the page shows the
 * official phone and email from lib/site-config.ts); no promise about third-party systems beyond what the platform
 * really uses (hosting, database and file storage, email); no promise of loans, grants, markets, jobs or buyers.
 * Change the text here; raise LEGAL_VERSION in lib/legal/index.ts when the meaning changes.
 */
export type LegalSection = { title: string; paragraphs?: string[]; items?: string[] };
export type LegalDoc = {
  crumb: string;
  title: string;
  intro: string;
  updated: string; // "Last updated {date}"
  sections: LegalSection[];
};
export type LegalChrome = {
  breadcrumbLabel: string;
  contactTitle: string;
  contactText: string;
  contactLink: string;
  phone: string;
  email: string;
  otherDoc: string;
};

export const legalChrome: Record<Locale, LegalChrome> = {
  en: {
    breadcrumbLabel: "Breadcrumb",
    contactTitle: "Questions about your information or these terms",
    contactText: "Contact TDSP using the official details below, or through the contact page.",
    contactLink: "Open the contact page",
    phone: "Phone",
    email: "Email",
    otherDoc: "Also read",
  },
  sw: {
    breadcrumbLabel: "Njia ya kurasa",
    contactTitle: "Maswali kuhusu taarifa zako au masharti haya",
    contactText: "Wasiliana na TDSP kwa mawasiliano rasmi yaliyo hapa chini, au kupitia ukurasa wa mawasiliano.",
    contactLink: "Fungua ukurasa wa mawasiliano",
    phone: "Simu",
    email: "Barua pepe",
    otherDoc: "Soma pia",
  },
};

export const privacy: Record<Locale, LegalDoc> = {
  en: {
    crumb: "Privacy Policy",
    title: "Privacy Policy",
    intro:
      "Your personal information is collected for the purpose of registering and managing your membership on the TDSP platform. It is not sold or used for unrelated external purposes.",
    updated: "Last updated {date}",
    sections: [
      {
        title: "1. What this policy covers",
        paragraphs: [
          "This policy explains what personal information Today's Development and Skills Promotion Organization (TDSP) collects through this website and member platform, why it is collected, who can see it and how you can ask for help with it.",
        ],
      },
      {
        title: "2. Information we collect",
        paragraphs: ["Depending on what you do on the platform, TDSP may collect:"],
        items: [
          "your name, phone number, email address, gender, region, district, ward, village and occupation;",
          "your date of birth, and your identity document type and number, where registration requires them;",
          "your profile photo, the photograph supplied for registration and a scan or photo of your identification document, where required;",
          "your membership application, member number, package and membership dates;",
          "payment references, payment dates and the payment receipts you upload for the joining fee or a package;",
          "service requests and other messages you send through the platform;",
          "sign-in and security information needed to run your account, such as your email address and when you signed in.",
        ],
      },
      {
        title: "3. Why we use it",
        items: [
          "to register you and manage your membership;",
          "to check your identity and your eligibility to join;",
          "to check and record payments, and to start or renew your package once a payment is verified;",
          "to run the membership service, including administration and record keeping;",
          "to communicate with you, for example verification codes, application decisions and notices;",
          "to provide the platform services you ask for;",
          "to keep the platform secure and to prevent misuse.",
        ],
      },
      {
        title: "4. What we do not do",
        paragraphs: [
          "TDSP does not sell your personal information. It does not use your information for unrelated external purposes. It uses it only for registering you, managing your membership and operating this platform.",
        ],
      },
      {
        title: "5. Who can see your information",
        paragraphs: [
          "Access to private member information is limited to authorised TDSP personnel who need it to carry out TDSP's operations. Access depends on the person's role. Agents (Wakala) can see only the people they registered, and they cannot see identity numbers or photographs. TDSP keeps a record of administrative actions on membership and payment records.",
        ],
      },
      {
        title: "6. How documents and receipts are protected",
        paragraphs: [
          "Identity photographs, identification documents, profile photos and payment receipts are kept in private storage. They are not publicly accessible. Authorised staff open a document or receipt only through a short-lived link, and each opening of an identification document is recorded.",
        ],
      },
      {
        title: "7. Technology providers that process data for TDSP",
        paragraphs: [
          "To run the platform, TDSP uses service providers that process information on TDSP's behalf. Your information is therefore handled on their systems, which may be located outside Tanzania:",
        ],
        items: [
          "Vercel, which hosts the website;",
          "Supabase, which provides the database, sign-in (authentication) and private file storage;",
          "Google (Gmail), which delivers emails such as verification codes and notices.",
        ],
      },
      {
        title: "8. How long we keep information",
        paragraphs: [
          "TDSP keeps personal information only as long as it is needed for legitimate operational, security, record keeping and legal purposes. A fixed retention period has not been published in this version of the policy.",
        ],
      },
      {
        title: "9. Your requests",
        paragraphs: [
          "You can contact TDSP to ask for help with your personal information, for example to understand what is held, to correct it or to raise a concern. TDSP will consider each request in line with applicable law and its operational obligations.",
        ],
      },
      {
        title: "10. Adults only",
        paragraphs: ["Membership is for adults. TDSP does not knowingly collect information about children."],
      },
      {
        title: "11. Changes to this policy",
        paragraphs: ["When this policy changes in a way that matters, TDSP will publish the new version here with its date. Registration records the version that applied when you registered."],
      },
    ],
  },
  sw: {
    crumb: "Sera ya Faragha",
    title: "Sera ya Faragha",
    intro:
      "Taarifa zako binafsi zinakusanywa kwa madhumuni ya kukusajili na kusimamia uanachama wako kwenye jukwaa la TDSP. Haziuzwi wala hazitumiwi kwa madhumuni mengine ya nje yasiyohusiana.",
    updated: "Imesasishwa mwisho {date}",
    sections: [
      {
        title: "1. Sera hii inahusu nini",
        paragraphs: [
          "Sera hii inaeleza ni taarifa gani binafsi ambazo Today's Development and Skills Promotion Organization (TDSP) inakusanya kupitia tovuti hii na jukwaa la wanachama, kwa nini zinakusanywa, nani anaweza kuziona na jinsi unavyoweza kuomba msaada kuhusu taarifa zako.",
        ],
      },
      {
        title: "2. Taarifa tunazokusanya",
        paragraphs: ["Kulingana na unachofanya kwenye jukwaa, TDSP inaweza kukusanya:"],
        items: [
          "jina lako, namba ya simu, barua pepe, jinsia, mkoa, wilaya, kata, kijiji na kazi unayofanya;",
          "tarehe yako ya kuzaliwa, na aina na namba ya kitambulisho chako, pale usajili unapozihitaji;",
          "picha ya wasifu wako, picha iliyotolewa kwa ajili ya usajili na skani au picha ya nakala ya kitambulisho chako, pale inapohitajika;",
          "ombi lako la uanachama, namba ya mwanachama, kifurushi na tarehe za uanachama;",
          "namba za kumbukumbu za malipo, tarehe za malipo na risiti za malipo unazopakia kwa ada ya kujiunga au kifurushi;",
          "maombi ya huduma na ujumbe mwingine unaotuma kupitia jukwaa;",
          "taarifa za kuingia na usalama zinazohitajika kuendesha akaunti yako, kama barua pepe yako na wakati ulipoingia.",
        ],
      },
      {
        title: "3. Kwa nini tunazitumia",
        items: [
          "kukusajili na kusimamia uanachama wako;",
          "kuhakiki utambulisho wako na sifa zako za kujiunga;",
          "kuhakiki na kurekodi malipo, na kuanza au kuhuisha kifurushi chako pindi malipo yamehakikiwa;",
          "kuendesha huduma ya uanachama, ikiwemo usimamizi na utunzaji wa kumbukumbu;",
          "kuwasiliana nawe, kwa mfano misimbo ya uthibitisho, maamuzi ya maombi na taarifa;",
          "kukupa huduma za jukwaa unazoomba;",
          "kulinda usalama wa jukwaa na kuzuia matumizi mabaya.",
        ],
      },
      {
        title: "4. Tusichokifanya",
        paragraphs: [
          "TDSP haiuzi taarifa zako binafsi. Haitumii taarifa zako kwa madhumuni ya nje yasiyohusiana. Inazitumia tu kukusajili, kusimamia uanachama wako na kuendesha jukwaa hili.",
        ],
      },
      {
        title: "5. Nani anaweza kuona taarifa zako",
        paragraphs: [
          "Ufikiaji wa taarifa binafsi za wanachama unaruhusiwa kwa watumishi walioidhinishwa wa TDSP wanaozihitaji kutekeleza shughuli za TDSP. Ufikiaji unategemea wadhifa wa mtu. Mawakala (Wakala) wanaona tu watu waliowasajili, na hawawezi kuona namba za vitambulisho wala picha. TDSP inatunza kumbukumbu ya hatua za kiutawala zinazofanywa kwenye kumbukumbu za uanachama na malipo.",
        ],
      },
      {
        title: "6. Jinsi nyaraka na risiti zinavyolindwa",
        paragraphs: [
          "Picha za utambulisho, nakala za vitambulisho, picha za wasifu na risiti za malipo zinahifadhiwa kwenye hifadhi ya siri. Hazifikiwi na umma. Watumishi walioidhinishwa hufungua nakala au risiti kupitia kiungo cha muda mfupi tu, na kila ufunguaji wa nakala ya kitambulisho unarekodiwa.",
        ],
      },
      {
        title: "7. Watoa huduma wa teknolojia wanaochakata taarifa kwa niaba ya TDSP",
        paragraphs: [
          "Ili kuendesha jukwaa, TDSP hutumia watoa huduma wanaochakata taarifa kwa niaba yake. Kwa hiyo taarifa zako hushughulikiwa kwenye mifumo yao, ambayo inaweza kuwa nje ya Tanzania:",
        ],
        items: [
          "Vercel, inayohifadhi tovuti;",
          "Supabase, inayotoa hifadhidata, uthibitisho wa kuingia (authentication) na hifadhi ya siri ya mafaili;",
          "Google (Gmail), inayowasilisha barua pepe kama misimbo ya uthibitisho na taarifa.",
        ],
      },
      {
        title: "8. Tunazitunza kwa muda gani",
        paragraphs: [
          "TDSP inatunza taarifa binafsi kwa muda tu unaohitajika kwa madhumuni halali ya uendeshaji, usalama, utunzaji wa kumbukumbu na kisheria. Muda maalum wa kutunza taarifa haujachapishwa kwenye toleo hili la sera.",
        ],
      },
      {
        title: "9. Maombi yako",
        paragraphs: [
          "Unaweza kuwasiliana na TDSP kuomba msaada kuhusu taarifa zako binafsi, kwa mfano kuelewa ni nini kimehifadhiwa, kukisahihisha au kuwasilisha wasiwasi wako. TDSP itazingatia kila ombi kwa kuzingatia sheria zinazotumika na wajibu wake wa kiutendaji.",
        ],
      },
      {
        title: "10. Watu wazima pekee",
        paragraphs: ["Uanachama ni kwa watu wazima. TDSP haikusanyi kwa makusudi taarifa za watoto."],
      },
      {
        title: "11. Mabadiliko ya sera hii",
        paragraphs: ["Sera hii ikibadilika kwa namna yenye umuhimu, TDSP itachapisha toleo jipya hapa pamoja na tarehe yake. Usajili unarekodi toleo lililokuwa likitumika ulipojisajili."],
      },
    ],
  },
};

export const terms: Record<Locale, LegalDoc> = {
  en: {
    crumb: "Terms and Conditions",
    title: "Terms and Conditions",
    intro: "These terms apply when you register for membership or use the TDSP platform. By registering you confirm that you have read them.",
    updated: "Last updated {date}",
    sections: [
      {
        title: "1. About the platform",
        paragraphs: [
          "The TDSP platform lets people register as members of Today's Development and Skills Promotion Organization (TDSP), manage their membership and use the services TDSP makes available to members.",
        ],
      },
      {
        title: "2. Your details",
        items: [
          "You must be an adult.",
          "The information you give must be true and complete, and you must keep it up to date.",
          "Keep your sign-in details private. You are responsible for activity on your account.",
        ],
      },
      {
        title: "3. Applying for membership",
        paragraphs: [
          "Submitting an application does not by itself make you a member. TDSP reviews each application and may approve it, ask for a correction or decline it. You become a member only when TDSP approves your application.",
        ],
      },
      {
        title: "4. Fees and payments",
        items: [
          "The joining fee is paid once. It is separate from any package.",
          "A package (Kawaida, Hai or Premium, paid monthly or yearly) is chosen and paid for separately, after you are approved.",
          "The amounts are shown in the platform before you pay. You pay outside the platform and then upload your receipt.",
          "Uploading a receipt does not confirm a payment. A TDSP administrator verifies it first. A package starts only when its own payment has been verified.",
          "If a package ends, there is a short grace period shown in the platform. After that your membership returns to basic access until you renew.",
          "Terms for refunds have not been published in this version. Contact TDSP if you have a question about a payment.",
        ],
      },
      {
        title: "5. Package benefits",
        paragraphs: [
          "The benefits shown for each package may be provisional until TDSP confirms them. TDSP connects members with information, services and opportunities. It does not guarantee loans, grants, jobs, buyers, markets or any particular outcome.",
        ],
      },
      {
        title: "6. Acceptable use",
        items: [
          "Do not give false information or use someone else's identity.",
          "Do not try to reach information or areas of the platform that you are not authorised to use.",
          "Do not upload unlawful or harmful files.",
        ],
      },
      {
        title: "7. Suspension",
        paragraphs: ["TDSP may suspend or end a membership where information is false or the platform is misused."],
      },
      {
        title: "8. Your information",
        paragraphs: ["How TDSP handles your personal information is explained in the Privacy Policy."],
      },
      {
        title: "9. Changes",
        paragraphs: ["TDSP may update these terms. The new version will be published here with its date."],
      },
    ],
  },
  sw: {
    crumb: "Masharti na Vigezo",
    title: "Masharti na Vigezo",
    intro: "Masharti haya yanatumika unapojisajili kuwa mwanachama au unapotumia jukwaa la TDSP. Kwa kujisajili unathibitisha kuwa umeyasoma.",
    updated: "Imesasishwa mwisho {date}",
    sections: [
      {
        title: "1. Kuhusu jukwaa",
        paragraphs: [
          "Jukwaa la TDSP linawawezesha watu kujisajili kuwa wanachama wa Today's Development and Skills Promotion Organization (TDSP), kusimamia uanachama wao na kutumia huduma ambazo TDSP inazitoa kwa wanachama.",
        ],
      },
      {
        title: "2. Taarifa zako",
        items: [
          "Lazima uwe mtu mzima.",
          "Taarifa unazotoa lazima ziwe za kweli na kamili, na lazima uzisasishe.",
          "Linda siri ya taarifa zako za kuingia. Unawajibika kwa shughuli zinazofanyika kwenye akaunti yako.",
        ],
      },
      {
        title: "3. Kuomba uanachama",
        paragraphs: [
          "Kuwasilisha ombi hakukufanyi kuwa mwanachama papo hapo. TDSP inapitia kila ombi na inaweza kuliidhinisha, kuomba marekebisho au kulikataa. Unakuwa mwanachama tu TDSP inapoidhinisha ombi lako.",
        ],
      },
      {
        title: "4. Ada na malipo",
        items: [
          "Ada ya kujiunga inalipwa mara moja tu. Ni tofauti na kifurushi chochote.",
          "Kifurushi (Kawaida, Hai au Premium, kwa mwezi au kwa mwaka) kinachaguliwa na kulipiwa kivyake, baada ya kuidhinishwa.",
          "Viwango vinaonyeshwa kwenye jukwaa kabla ya kulipa. Unalipa nje ya jukwaa kisha unapakia risiti yako.",
          "Kupakia risiti hakuthibitishi malipo. Msimamizi wa TDSP anaihakiki kwanza. Kifurushi kinaanza tu malipo yake yakishahakikiwa.",
          "Kifurushi kikiisha, kuna kipindi kifupi cha neema kinachoonyeshwa kwenye jukwaa. Baada ya hapo uanachama wako unarudi kwenye ufikiaji wa msingi hadi uhuishe.",
          "Masharti ya kurejeshewa pesa hayajachapishwa kwenye toleo hili. Wasiliana na TDSP ukiwa na swali kuhusu malipo.",
        ],
      },
      {
        title: "5. Faida za vifurushi",
        paragraphs: [
          "Faida zinazoonyeshwa kwa kila kifurushi zinaweza kuwa za muda hadi TDSP itakapozithibitisha. TDSP inaunganisha wanachama na taarifa, huduma na fursa. Haidhamini mikopo, ruzuku, ajira, wanunuzi, masoko wala matokeo yoyote maalum.",
        ],
      },
      {
        title: "6. Matumizi yanayokubalika",
        items: [
          "Usitoe taarifa za uongo wala kutumia utambulisho wa mtu mwingine.",
          "Usijaribu kufikia taarifa au sehemu za jukwaa ambazo huruhusiwi kuzitumia.",
          "Usipakie mafaili yasiyo halali au yenye madhara.",
        ],
      },
      {
        title: "7. Kusimamishwa",
        paragraphs: ["TDSP inaweza kusimamisha au kumaliza uanachama pale taarifa zinapokuwa za uongo au jukwaa linapotumiwa vibaya."],
      },
      {
        title: "8. Taarifa zako",
        paragraphs: ["Jinsi TDSP inavyoshughulikia taarifa zako binafsi imeelezwa kwenye Sera ya Faragha."],
      },
      {
        title: "9. Mabadiliko",
        paragraphs: ["TDSP inaweza kusasisha masharti haya. Toleo jipya litachapishwa hapa pamoja na tarehe yake."],
      },
    ],
  },
};
