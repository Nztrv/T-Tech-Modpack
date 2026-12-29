// Custom Age-Gate Items & Disabled Cataclysm Eye Registry (1.20.1 Forge / KubeJS)
//
// Rhino 2001.2.3 safe: use `var` inside loops.

// Layer 2/3/4/5 shared registry of disabled unobtainable Cataclysm Eyes
// (note: Cataclysm 3.31 IDs use `*_eye`, NOT `eye_of_*`).
global.erasedCataclysmEyes = [
  'cataclysm:flame_eye',
  'cataclysm:void_eye',
  'cataclysm:monstrous_eye',
  'cataclysm:mech_eye',
  'cataclysm:abyss_eye',
  'cataclysm:cursed_eye',
  'cataclysm:storm_eye'
]

StartupEvents.registry('item', event => {
  event.create('remnant_sigil')
    .displayName('Ancient Remnant Sigil')
    .rarity('epic')
    .glow(true)
    .maxStackSize(16)
    .tooltip(Text.gold('Dropped exclusively by the Ancient Remnant on Abydos. Unlocks the next age of progression.'))
})

// Layer 2: Prune disabled Eyes from Cataclysm's creative tab
try {
  StartupEvents.modifyCreativeTab('cataclysm:cataclysm_item', event => {
    for (var i = 0; i < global.erasedCataclysmEyes.length; i++) {
      event.remove(global.erasedCataclysmEyes[i])
    }
  })
} catch (err) {
  console.warn('[progression_items] Could not modify cataclysm:cataclysm_item creative tab: ' + err)
}
