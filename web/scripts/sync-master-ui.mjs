import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "node_modules/@master/ui/dist/standalone.css");
const dest = join(root, "public/vendor/master-ui.css");
mkdirSync(dirname(dest), { recursive: true });
copyFileSync(src, dest);
console.log("synced Master UI CSS -> public/vendor/master-ui.css");
