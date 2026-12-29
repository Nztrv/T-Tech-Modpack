// Hard Dimension Quarantine Safety Net for Alex's Mobs (1.20.1 Forge / KubeJS)
//
// Toggle this single line to true if you ever re-enable Alex's Mobs in Nether/End.
// NOTE: old_world:old_world is ALWAYS unconditionally blocked regardless of this flag.
const ALLOW_ALEXS_MOBS_NETHER_END = false

const _QuarantineRegistries = Java.loadClass('net.minecraftforge.registries.ForgeRegistries')
const _QuarantineEventResult = Java.loadClass('net.minecraftforge.eventbus.api.Event$Result')

const _QUARANTINED_OLD_WORLD_DIM = 'old_world:old_world'
const _QUARANTINED_OVERWORLD_DIM = 'minecraft:overworld'

// Only block natural/worldgen/structure-driven spawns.
// Intentional spawns (SPAWN_EGG, COMMAND, BREEDING, BUCKET, MOB_SUMMONED, DISPENSER, SPAWNER, CONVERSION) are allowed.
const _BLOCKED_SPAWN_TYPES = {
  NATURAL: true,
  CHUNK_GENERATION: true,
  STRUCTURE: true,
  PATROL: true,
  EVENT: true,
  REINFORCEMENT: true,
  JOCKEY: true
}

function _getQuarantineEntityNamespace(entity) {
  if (!entity) return null
  var key = _QuarantineRegistries.ENTITY_TYPES.getKey(entity.getType())
  return key ? String(key.getNamespace()) : null
}

function _getQuarantineDimensionId(levelAccessor) {
  if (!levelAccessor) return null
  try {
    var serverLevel = levelAccessor.getLevel ? levelAccessor.getLevel() : levelAccessor
    if (serverLevel && serverLevel.dimension) {
      return String(serverLevel.dimension().location().toString())
    }
  } catch (e) {}
  try {
    if (levelAccessor.dimension) {
      return String(levelAccessor.dimension().location().toString())
    }
  } catch (e2) {}
  return null
}

function _shouldBlockAlexsMobSpawn(event) {
  var entity = event.getEntity()
  if (_getQuarantineEntityNamespace(entity) !== 'alexsmobs') return false

  var spawnType = event.getSpawnType()
  if (!spawnType) return false
  var spawnTypeName = String(spawnType.name())
  if (!_BLOCKED_SPAWN_TYPES[spawnTypeName]) return false

  var dimId = _getQuarantineDimensionId(event.getLevel())
  if (!dimId) return false

  // Always unconditionally block Old World (Beta 1.7.3)
  if (dimId === _QUARANTINED_OLD_WORLD_DIM) return true

  // Block all other non-Overworld dimensions unless explicitly enabled above
  if (!ALLOW_ALEXS_MOBS_NETHER_END && dimId !== _QUARANTINED_OVERWORLD_DIM) {
    return true
  }

  return false
}

global.handleDimensionMobQuarantine = function (event) {
  if (_shouldBlockAlexsMobSpawn(event)) {
    event.setSpawnCancelled(true)
    event.setCanceled(true)
  }
}

global.handleDimensionMobPositionCheck = function (event) {
  if (_shouldBlockAlexsMobSpawn(event)) {
    event.setResult(_QuarantineEventResult.DENY)
  }
}
