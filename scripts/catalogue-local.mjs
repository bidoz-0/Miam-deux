// Même forme que les six lectures du catalogue public. Aucune donnée de compte.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const read = file => JSON.parse(readFileSync('catalogue/' + file, 'utf8'))
const names = file => new Map(read(file).map(({id, name_fr}) => [id, {name_fr}]))

export function localCatalog() {
  const food = names('ingredients.json'), tools = names('equipements.json')
  const rows = [], parts = [], steps = [], equipment = [], images = []
  for (const file of readdirSync('catalogue/recettes').filter(f => f.endsWith('.json')).sort()) {
    const {ingredients, etapes, equipements, image, ...recipe} = read('recettes/' + file)
    const recipe_id = recipe.id
    rows.push(recipe)
    for (const {ingredient_id, display_qty, display_unit, preparation_note} of ingredients)
      parts.push({recipe_id, display_qty, display_unit, preparation_note, ingredients: food.get(ingredient_id)})
    etapes.forEach(({instruction_text, timer_minutes}, k) =>
      steps.push({recipe_id, instruction_text, timer_minutes, step_number: k + 1}))
    for (const {equipment_id, student_alternative} of equipements)
      equipment.push({recipe_id, student_alternative, equipment: tools.get(equipment_id)})
    if (image) images.push({recipe_id, image_url_thumb: image.image_url_thumb || image.image_url_full,
      attribution_text: image.attribution_text})
  }
  return [rows, [], parts, steps, equipment, images]
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  writeFileSync(process.argv[2], JSON.stringify(localCatalog()))
