// Option A: Map YTech wild animal ancestors to Butchery carcasses when killed with
// a #butchery:cleaver weapon, and add Hardcore Torches animal fat drops so players
// are never softlocked out of lantern oil in the Stone/Copper Age.

LootJS.modifiers(event => {
  const carcassMappings = [
    ['ytech:aurochs', 'butchery:cow_carcass'],
    ['ytech:mouflon', 'butchery:sheep_carcass'],
    ['ytech:wild_boar', 'butchery:pig_carcass'],
    ['ytech:fowl', 'butchery:chicken_carcass']
  ]

  for (let i = 0; i < carcassMappings.length; i++) {
    const entityId = carcassMappings[i][0]
    const carcassId = carcassMappings[i][1]
    event
      .addEntityLootModifier(entityId)
      .matchMainHand('#butchery:cleaver')
      .addLoot(carcassId)
  }

  const fatMobs = ['ytech:aurochs', 'ytech:mouflon', 'ytech:wild_boar', 'ytech:deer']
  for (let j = 0; j < fatMobs.length; j++) {
    event
      .addEntityLootModifier(fatMobs[j])
      .randomChance(0.65)
      .addLoot(LootEntry.of('hardcore_torches:animal_fat').limitCount([1, 2]))
  }

  // Unify all Butchery carcass/entity animal fat drops into hardcore_torches:animal_fat
  event.addLootTypeModifier(LootType.BLOCK).replaceLoot('butchery:animal_fat', 'hardcore_torches:animal_fat', true)
  event.addLootTypeModifier(LootType.ENTITY).replaceLoot('butchery:animal_fat', 'hardcore_torches:animal_fat', true)
})
