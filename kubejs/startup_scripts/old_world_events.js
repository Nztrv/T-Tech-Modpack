// KubeJS exposes ForgeEvents only to startup scripts.
const OLD_WORLD_DIM = 'old_world:old_world'
const NETHER_DIM = 'minecraft:the_nether'

ForgeEvents.onEvent('net.minecraftforge.event.entity.player.PlayerSetSpawnEvent', event => {
  try {
    var spawnLevel = event.spawnLevel
    var newSpawn = event.newSpawn
    if (spawnLevel && spawnLevel.location().toString() === OLD_WORLD_DIM && newSpawn != null) {
      var data = event.entity.persistentData
      var tag = data.getCompound('old_world_bed')
      tag.putInt('x', newSpawn.x)
      tag.putInt('y', newSpawn.y)
      tag.putInt('z', newSpawn.z)
      data.put('old_world_bed', tag)
    }
  } catch (err) {
    console.error('[old_world_rules] PlayerSetSpawnEvent error: ' + err)
  }
})

ForgeEvents.onEvent('net.minecraftforge.event.entity.player.PlayerEvent$PlayerRespawnEvent', event => {
  try {
    if (global.handleOldWorldRespawn) {
      global.handleOldWorldRespawn(event.entity, event.isEndConquered())
    }
  } catch (err) {
    console.error('[old_world_rules] PlayerRespawnEvent error: ' + err)
  }
})

ForgeEvents.onEvent('net.minecraftforge.event.level.BlockEvent$PortalSpawnEvent', event => {
  try {
    if (event.level.dimension().location().toString() === OLD_WORLD_DIM) {
      event.setCanceled(true)
    }
  } catch (err) {
    console.error('[old_world_rules] PortalSpawnEvent error: ' + err)
  }
})

ForgeEvents.onEvent('net.minecraftforge.event.entity.EntityTravelToDimensionEvent', event => {
  try {
    var fromDim = event.entity.level().dimension().location().toString()
    var toDim = event.dimension.location().toString()
    if (fromDim === OLD_WORLD_DIM && toDim === NETHER_DIM) {
      event.setCanceled(true)
    }
  } catch (err) {
    console.error('[old_world_rules] EntityTravelToDimensionEvent error: ' + err)
  }
})
