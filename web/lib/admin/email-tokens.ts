export const EMAIL_TOKENS = [
  "BorrowerName",
  "BookTitle",
  "DueDate",
  "BorrowedAt",
  "ReturnedAt",
  "CatalogUrl",
  "MyLibraryUrl",
] as const;

export type EmailToken = (typeof EMAIL_TOKENS)[number];

export const EMAIL_TOKEN_LABEL: Record<EmailToken, string> = {
  BorrowerName: "čitateľ",
  BookTitle: "kniha",
  DueDate: "termín",
  BorrowedAt: "požičané",
  ReturnedAt: "vrátené",
  CatalogUrl: "katalóg",
  MyLibraryUrl: "moje výpožičky",
};

export const EMAIL_SAMPLE_TOKENS: Record<EmailToken, string> = {
  BorrowerName: "Eva Horváthová",
  BookTitle: "Básne",
  DueDate: "20. 12. 2026",
  BorrowedAt: "6. 12. 2026",
  ReturnedAt: "18. 12. 2026",
  CatalogUrl: "https://kniznica.skola.sk/books",
  MyLibraryUrl: "https://kniznica.skola.sk/bookings",
};
