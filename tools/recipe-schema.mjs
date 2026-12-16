// Writes docs/recipe.schema.json, the recipe format as a JSON Schema
// (src/services/recipeSchema.js): for editors (autocomplete and checks
// of a recipe's YAML) and for assistants that write recipes.
//   node tools/recipe-schema.mjs           write it
//   node tools/recipe-schema.mjs --check   fail if it is out of date
import fs from 'node:fs';
import { recipeJsonSchema } from '../src/services/recipeSchema.js';

const file = new URL('../docs/recipe.schema.json', import.meta.url);
const text = `${JSON.stringify(recipeJsonSchema(), null, 2)}\n`;
if (process.argv.includes('--check')) {
  const now = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  if (now !== text) { console.error('docs/recipe.schema.json is out of date: run node tools/recipe-schema.mjs'); process.exit(1); }
  console.log('docs/recipe.schema.json: up to date');
} else {
  fs.writeFileSync(file, text);
  console.log(`docs/recipe.schema.json: ${text.length} bytes`);
}
