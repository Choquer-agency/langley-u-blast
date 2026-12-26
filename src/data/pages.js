import { parse } from "csv-parse/sync";
import mapping from "../../launch-keywords-by-page.csv?raw";
import content from "./content.json";
import captions from "../../assets/photography/captions.json";

export const pages = parse(mapping, {
  columns: true,
  skip_empty_lines: true,
}).map((row) => ({
  ...content[row.page_id],
  id: Number(row.page_id.slice(1)),
  title: row.planned_h1,
  path: row.canonical_path,
  image: "/assets/photography/" + row.page_id + ".webp",
  caption: captions[row.page_id],
}));
export const pageById = new Map(pages.map((page) => [page.id, page]));
