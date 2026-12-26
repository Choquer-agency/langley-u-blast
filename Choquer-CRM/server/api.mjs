import { makeHandler } from "./handler.mjs";
import { makeBlobStorage } from "./storage.mjs";
import { page } from "../.build/page.mjs";
export default makeHandler({ storage: makeBlobStorage(), page });
