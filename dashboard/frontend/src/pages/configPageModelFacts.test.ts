import { describe, expect, it } from 'vitest'

import generatedCatalog from '../modelCatalogDocument'
import type { BuiltInModelCatalog } from '../types/modelCatalog'
import {
  canonicalizeConfigForManagerSave,
  projectCanonicalConfigForManager,
} from './configPageCanonicalization'
import { buildDeletedModelsConfig, buildEditedModelConfig } from './configPageModelMutations'
import { getNormalizedModels } from './configPageModelNormalization'
import { editModelFormData } from './configPageModelsSectionSupport'
import type { ConfigData } from './configPageSupport'

const catalog = generatedCatalog as unknown as BuiltInModelCatalog
const builtIn = catalog.models.find((model) => model.id === 'zai/glm-5.3-flash')!

// Two aliases of one catalog model in a v0.5 configuration, each with facts of
// its own on its providers.models[] entry.
const config = (): ConfigData =>
  ({
    version: 'v0.5',
    providers: {
      models: [
        { name: 'eu', catalog: builtIn.id, description: 'EU deployment', tags: ['eu'] },
        { name: 'us', catalog: builtIn.id, description: 'US deployment' },
      ],
    },
    recipes: [{ name: 'default', decisions: [] }],
  }) as unknown as ConfigData

const load = (saved: ConfigData) => {
  const view = projectCanonicalConfigForManager(saved)
  return { view, models: getNormalizedModels(view, catalog) }
}

describe('the facts of catalog-backed models', () => {
  it('are shown over the catalog entry, each on its own alias', () => {
    const { models } = load(config())
    expect(models.map(({ name, description }) => [name, description])).toEqual([
      ['eu', 'EU deployment'],
      ['us', 'US deployment'],
    ])
    expect(models[1].tags).toEqual(builtIn.tags)
  })

  it('come back unchanged from a save that edits no model', () => {
    expect(canonicalizeConfigForManagerSave(load(config()).view)).toEqual(config())
  })

  it('keep an edit of one alias, now and after a reload', () => {
    let saved = config()
    for (const description of ['First edit', 'Second edit']) {
      const { view, models } = load(saved)
      const form = { ...editModelFormData(models[1]), description }
      saved = canonicalizeConfigForManagerSave(buildEditedModelConfig(view, models[1], form))
      expect(load(saved).models.map((model) => model.description)).toEqual([
        'EU deployment',
        description,
      ])
    }
  })

  it('go with their alias when it is deleted', () => {
    const { view, models } = load(config())
    const saved = canonicalizeConfigForManagerSave(buildDeletedModelsConfig(view, models, ['eu']))
    expect(saved.providers?.models).toEqual([config().providers!.models[1]])
  })
})
