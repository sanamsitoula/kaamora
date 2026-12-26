import { z } from "zod";

// Zod's compiled parsers need eval, which the Content-Security-Policy forbids.
// Imported first, because schemas are built as their modules load.
z.config({ jitless: true });
