import "server-only";
import { demoDataOn } from "@/lib/demo-data/gate";
import type { MemberNotification, NotificationCategory } from "@/lib/data/notifications";
import type { Locale } from "@/lib/i18n/config";

/**
 * DEMONSTRATION notifications for the Arifa layout. Invented: not messages from TDSP and not any member's data.
 * Needs the explicit opt-in TDSP_DEMO_NOTIFICATIONS=1 and is refused whenever VERCEL_ENV is "production".
 * In demo mode "mark as read" changes the page only; nothing is sent anywhere.
 */
export const demoNotificationsEnabled = () => demoDataOn("NOTIFICATIONS");

type Seed = [NotificationCategory, string, boolean, string | null, string, string, string, string]; // category, ISO date, read, link, sw title, sw body, en title, en body
const S: Seed[] = [
  ["training", "2026-12-02T10:24:00+03:00", false, "/member/training", "Mafunzo Mapya: Kilimo Hai na Usimamizi", "Habari Mwanachama,\n\nTDSP inakualika kushiriki mafunzo ya Kilimo Hai na Usimamizi wa Udongo yatakayofanyika katika Wilaya ya Temeke. Mafunzo haya yanalenga kuongeza uzalishaji, kuboresha udongo na kupunguza gharama za uzalishaji.\n\nTarehe: 10 – 12 Des 2026\nMahali: Temeke, Dar es Salaam\n\nNafasi ni chache, tafadhali jisajili mapema.", "New Training: Organic Farming and Soil Management", "Dear member,\n\nTDSP invites you to training on Organic Farming and Soil Management in Temeke District. It aims to raise production, improve soil and lower production costs.\n\nDate: 10 – 12 Dec 2026\nPlace: Temeke, Dar es Salaam\n\nPlaces are limited, so please register early."],
  ["membership", "2026-12-01T16:40:00+03:00", false, "/member/membership", "Uanachama Wako Umeidhinishwa", "Hongera! Maombi yako ya uanachama yameidhinishwa. Sasa unaweza kutumia huduma za mwanachama.", "Your Membership Is Approved", "Congratulations! Your membership application is approved. You can now use member services."],
  ["general", "2026-11-30T09:15:00+03:00", true, null, "Ripoti ya Mradi Imechapishwa", "Ripoti ya utekelezaji wa miradi ya TDSP 2025 sasa inapatikana kwenye Nyaraka.", "Project Report Published", "The TDSP 2025 project delivery report is now available under Documents."],
  ["market", "2026-11-28T14:22:00+03:00", true, "/member/markets", "Fursa ya Masoko: Mazao ya Bustani", "Fursa mpya ya soko la mazao ya bustani katika Mkoa wa Temeke. Angalia Masoko kwa maelezo.", "Market Opportunity: Garden Produce", "A new market opportunity for garden produce in Temeke. See Markets for details."],
  ["service", "2026-11-26T11:08:00+03:00", true, "/member/service-requests", "Mabadiliko ya Mfumo", "Tumeongeza huduma mpya za maombi ya huduma na kuboresha kasi ya mfumo.", "System Changes", "We added new service request features and improved system speed."],
  ["training", "2026-11-24T10:00:00+03:00", true, null, "Mafunzo Yamekamilika: Uongezaji Thamani", "Mafunzo ya Uongezaji Thamani wa Mazao yamekamilika. Asante kwa kushiriki.", "Training Completed: Adding Value", "The Adding Value to Produce training has ended. Thank you for taking part."],
  ["application", "2026-11-22T15:30:00+03:00", true, null, "Ombi Lako Linapitiwa", "Ombi lako linapitiwa na timu ya TDSP. Utaarifiwa hatua inayofuata.", "Your Application Is Being Reviewed", "Your application is being reviewed by the TDSP team. You will be told the next step."],
  ["general", "2026-11-20T08:45:00+03:00", true, null, "Tangazo: Mkutano wa Wanachama", "Mkutano wa wanachama utatangazwa hivi karibuni. Fuatilia arifa zako.", "Announcement: Members' Meeting", "A members' meeting will be announced soon. Keep an eye on your notifications."],
  ["market", "2026-11-18T13:10:00+03:00", true, null, "Fursa ya Masoko: Asali", "Wanunuzi wa asali wanatafutwa. Angalia Masoko kwa maelezo.", "Market Opportunity: Honey", "Honey buyers are being sought. See Markets for details."],
  ["service", "2026-11-16T09:20:00+03:00", true, null, "Ombi la Huduma Limepokelewa", "Ombi lako la huduma limepokelewa na linasubiri kupitiwa.", "Service Request Received", "Your service request has been received and is awaiting review."],
  ["membership", "2026-11-14T17:05:00+03:00", true, null, "Taarifa za Uanachama Zimesasishwa", "Taarifa za uanachama wako zimesasishwa kwenye mfumo.", "Membership Details Updated", "Your membership details were updated in the system."],
  ["training", "2026-11-12T12:00:00+03:00", true, null, "Mafunzo Yanakuja: Ufugaji Bora", "Mafunzo ya Ufugaji Bora wa Mifugo yanakuja. Angalia ukurasa wa Mafunzo.", "Upcoming Training: Better Livestock Keeping", "Better Livestock Keeping training is coming up. See the Training page."],
  ["general", "2026-11-10T10:30:00+03:00", true, null, "Tangazo: Jarida Jipya", "Jarida jipya la TDSP limechapishwa.", "Announcement: New Newsletter", "A new TDSP newsletter has been published."],
  ["application", "2026-11-08T14:00:00+03:00", true, null, "Nyaraka za Ombi Zimepokelewa", "Tumepokea nyaraka za ombi lako.", "Application Documents Received", "We received the documents for your application."],
  ["market", "2026-11-06T11:40:00+03:00", true, null, "Fursa ya Masoko: Mboga", "Mahitaji mapya ya mboga yametangazwa.", "Market Opportunity: Vegetables", "New demand for vegetables has been announced."],
  ["service", "2026-11-04T16:15:00+03:00", true, null, "Ombi la Huduma Limekamilika", "Ombi lako la huduma limekamilika.", "Service Request Completed", "Your service request is complete."],
  ["general", "2026-11-02T09:00:00+03:00", true, "/member/profile", "Tangazo: Sasisha Wasifu Wako", "Tafadhali hakikisha taarifa za wasifu wako ni sahihi.", "Announcement: Update Your Profile", "Please make sure your profile details are correct."],
  ["membership", "2026-10-30T12:25:00+03:00", true, null, "Karibu TDSP", "Karibu kwenye jukwaa la wanachama wa TDSP.", "Welcome to TDSP", "Welcome to the TDSP members' platform."],
];

export const demoNotifications = (lang: Locale): MemberNotification[] =>
  S.map(([category, at, read, link, ts, tb, te, eb], i) => ({
    id: `demo-${String(i + 1).padStart(2, "0")}`, category, title: lang === "sw" ? ts : te, body: lang === "sw" ? tb : eb, link,
    createdAt: new Date(at).toISOString(), readAt: read ? new Date(at).toISOString() : null,
  }));
