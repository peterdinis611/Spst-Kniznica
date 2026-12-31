/** Public usage rules for SPST Knižnica. Keep the warning close to the live policy. */
export const USAGE_RULES_PATH = "/usage-rules";

export const AUTOMATION_WARNING =
  "Pozor však na automatizáciu: pravidlá SPST Knižnice zakazujú boty a scraping, takže automatické sťahovanie katalógu, hromadné rezervácie, hromadné správy či sťahovanie údajov čitateľov môžu skončiť obmedzením alebo zablokovaním prístupu.";

export const usageAllowed = [
  {
    title: "Prehliadať fond",
    detail:
      "Katalóg kníh, autorov a kategórií je verejný. Hľadaj, filtruj a otváraj detaily ako bežný čitateľ.",
  },
  {
    title: "Rezervovať vlastné výpožičky",
    detail:
      "Po prihlásení školským účtom si môžeš rezervovať titul, sledovať frontu a pozerať svoju knižnicu.",
  },
  {
    title: "Nahlásiť chybu",
    detail:
      "Ak niečo na webe nefunguje, pošli tiket. To je určená cesta, nie automatický skript.",
  },
] as const;

export const usageForbidden = [
  {
    title: "Boty a scraping",
    detail:
      "Zákaz platí pre crawlery, skripty a služby, ktoré systematicky sťahujú katalóg, obálky alebo texty stránok.",
  },
  {
    title: "Hromadné sťahovanie fondu",
    detail:
      "Nesmieš strojovo kopírovať celý katalóg, exportovať zoznamy mimo oficiálnych školských nástrojov ani klonovať web.",
  },
  {
    title: "Automatické rezervácie a správy",
    detail:
      "Hromadné rezervácie, opakované požiadavky na výpožičky a automatické správy cez účet alebo formuláre sú zakázané.",
  },
  {
    title: "Údaje iných ľudí",
    detail:
      "Nesmieš sťahovať ani zbierať údaje čitateľov, históriu výpožičiek, pokuty ani interné školské záznamy.",
  },
] as const;

export const usageEnforcement = [
  "Známe AI a tréningové crawlery web odmietne.",
  "Príliš veľa požiadaviek skončí stránkou 429 a dočasným spomalením.",
  "Pri opakovanom porušení môže škola obmedziť alebo zablokovať prístup k účtu aj k webu.",
] as const;
