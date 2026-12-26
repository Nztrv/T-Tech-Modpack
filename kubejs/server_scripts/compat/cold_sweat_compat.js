// Cold Sweat 2.4.5 prototype compatibility module (dev branch).
// Uses Cold Sweat's native KubeJS API (ColdSweatEvents.registries) to register:
//   1. Hardcore Torches & YTech block heat sources (lit states where applicable).
//   2. YTech primitive hides & leather strips as Cold Sweat insulation items.

ColdSweatEvents.registries(event => {
  try {
    // Hardcore Torches lit campfire & stove (strong localized warmth)
    event.addBlockTemperature(0.35, 'mc', block => {
      block
        .blocks('hardcore_torches:hardcore_campfire', 'hardcore_torches:stove')
        .state('lit', true)
        .range(5)
        .maxEffect(0.75)
        .fades(true)
    })

    // Hardcore Torches lit torches & lanterns (gentle warmth)
    event.addBlockTemperature(0.15, 'mc', block => {
      block
        .blocks(
          'hardcore_torches:lit_torch',
          'hardcore_torches:lit_wall_torch',
          'hardcore_torches:lit_lantern'
        )
        .range(3)
        .maxEffect(0.35)
        .fades(true)
    })

    // YTech Fire Pit (warmth while lit)
    event.addBlockTemperature(0.35, 'mc', block => {
      block
        .blocks('ytech:fire_pit')
        .state('lit', true)
        .range(5)
        .maxEffect(0.75)
        .fades(true)
    })

    // YTech Primitive Smelter & Alloy Smelter (radiates strong heat while lit)
    event.addBlockTemperature(0.45, 'mc', block => {
      block
        .blocks('ytech:primitive_smelter', 'ytech:primitive_alloy_smelter')
        .state('lit', true)
        .range(6)
        .maxEffect(1.0)
        .fades(true)
    })

    // YTech hides & leather strips as sewing-table insulation items (cold, heat)
    event.addInsulator(ins => {
      ins
        .items('ytech:raw_hide')
        .slot('armor')
        .insulation(2.0, 0.5)
    })
    event.addInsulator(ins => {
      ins
        .items('ytech:leather_strips')
        .slot('armor')
        .insulation(1.5, 0.5)
    })

    console.info('[cold_sweat_compat] Registered Hardcore Torches & YTech block heat sources and insulation items')
  } catch (err) {
    console.error('[cold_sweat_compat] Failed to register Cold Sweat compat: ' + err)
  }
})
