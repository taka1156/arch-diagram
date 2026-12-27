// diagram-core の公開入口（ここ以外から import しない）。ブラウザでも Worker でも動く

// diagram
export * from "./diagram/schema";
export { migrate } from "./diagram/migrate";
export type { WrappedDoc } from "./diagram/migrate";
export {
  normalizeDoc,
  normalizeEdge,
  normalizeFile,
  normalizeNode,
  type NormalizeOptions,
} from "./diagram/normalize";

// validate
export {
  validate,
  hasStructureIssues,
  type ValidateOptions,
  type ValidationResult,
} from "./validate/validate";
export {
  ISSUE_CODES,
  type Issue,
  type IssueCode,
  type IssueKind,
} from "./validate/messages";
export { MIN_NODE_GAP, TEXT_MARGIN } from "./validate/rules";

// catalog
export {
  FALLBACK_ICON,
  ICONS,
  OCTICONS_ALL_CATEGORY,
  categories,
  genericSvg,
  getIcon,
  hasIcon,
  iconLicense,
  searchCatalog,
  suggestIcons,
  tintGroup,
  type CatalogItem,
  type BrandIconEntry,
  type CatalogQuery,
  type IconEntry,
  type IconFamily,
  type IconLicense,
  type TintGroup,
} from "./catalog/catalog";
export {
  CF_ICON_SOURCE,
  CREDITS,
  creditLine,
  creditsFor,
  type Credit,
  type CreditKey,
} from "./catalog/credits";

// examples
export { EXAMPLES, getExample, type Example } from "./examples/index";

// render
export * from "./render/geometry";
export * from "./render/svg";

// export
export {
  buildDrawio,
  buildDrawioLibrary,
  type DrawioOptions,
} from "./export/drawio";
export { toMermaid } from "./export/mermaid";

// edit-url
export {
  EDIT_HASH_KEY,
  EDIT_URL_PREFIX_ALLOWANCE,
  MAX_EDIT_URL_LENGTH,
  editHash,
  encodeDiagram,
} from "./edit-url/encode";
export { decodeDiagram, editPayloadFromHash } from "./edit-url/decode";

// util
export { base64Utf8, svgDataUri } from "./util/base64";
export { parseJson } from "./util/json";
export type { JsonObject, JsonValue } from "./util/json";
