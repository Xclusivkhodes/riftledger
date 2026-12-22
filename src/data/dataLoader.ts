import rawDataset from "./dataset.json";
import { DatasetPayload } from "../types/domain";

export { validateCustomMatchesJson, exportSeriesMarkdown } from "./matchUtils";

export function loadBundledDataset(): DatasetPayload {
  return rawDataset as unknown as DatasetPayload;
}
