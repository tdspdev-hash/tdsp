import { organisationEn } from "./dictionaries/organisation-en";
import { organisationSw } from "./dictionaries/organisation-sw";

export const organisationDict = (lang: string) => (lang === "sw" ? organisationSw : organisationEn);
