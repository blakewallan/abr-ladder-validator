import { profileDeclaredRule } from "./profile-declared.js";

export { profileDeclaredRule } from "./profile-declared.js";

import type { Rule } from "../../types.js";
import type { DASHManifest } from "../../loaders/dash.js";

export const ALL_DASH_RULES: Rule<DASHManifest>[] = [profileDeclaredRule];
