export type {
  AuthorDto,
  BookDetail,
  BookListItem,
  CarouselBook,
  CategoryDto,
  CoverMotif,
} from "./types";
export type { CatalogAuthor, CatalogBook, CatalogCategory } from "./mappers";
export {
  mapAuthor,
  mapBookDetail,
  mapBookListItem,
  mapCategory,
  publicCatalogBlurb,
  COPY_STATUS_LABEL,
  COPY_STATUS_BY_NAME,
  copyStatusLabel,
  catalogCopyLabel,
  type CopyStatusCode,
} from "./mappers";
export {
  mapBookCopyLookup,
  copyStatusCode,
  type BookCopyLookup,
  type BookCopyLookupDto,
} from "./copy-lookup";
export {
  fetchBookDetail,
  fetchCarouselBooks,
  toCarouselBooks,
} from "./books";
