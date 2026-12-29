// Behavioral rules for the "Old World" (Beta 1.7.3) starting dimension
// and "New World" (1.20.1 Overworld):
//   1. Compute and cache a verified dry surface spawn point in old_world:old_world.
//   2. Ensure players start cleanly on the Old World surface with no suffocation.
//   3. Respawn players in the Old World on death (optionally respecting Old World beds).
//   4. Drop players in the Old World when exiting the End via the End Exit Portal.
//   5. Block Nether portals from being lit in or linking to the Old World.

const OLD_WORLD_DIM = 'old_world:old_world'
const RESPECT_OLD_WORLD_BED = true
const FORCE_OLD_WORLD_ON_DEATH = true

const BlockPos = Java.loadClass('net.minecraft.core.BlockPos')
const Heightmap = Java.loadClass('net.minecraft.world.level.levelgen.Heightmap')
const BedBlock = Java.loadClass('net.minecraft.world.level.block.BedBlock')

function isSafeSpawnColumn(level, x, z) {
  level.getChunk(x >> 4, z >> 4)
  const y = level.getHeight(Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, x, z)
  if (y < 64 || y > 125) return null

  const below = level.getBlockState(new BlockPos(x, y - 1, z))
  const at = level.getBlockState(new BlockPos(x, y, z))
  const above = level.getBlockState(new BlockPos(x, y + 1, z))

  if (!below.blocksMotion() || !below.fluidState.isEmpty()) return null
  if (at.blocksMotion() || !at.fluidState.isEmpty()) return null
  if (above.blocksMotion() || !above.fluidState.isEmpty()) return null

  return { x: x + 0.5, y: y, z: z + 0.5 }
}

function getOrComputeOldWorldSpawn(server) {
  const data = server.persistentData
  if (data.contains('old_world_spawn')) {
    var saved = data.getCompound('old_world_spawn')
    return {
      x: saved.getDouble('x'),
      y: saved.getDouble('y'),
      z: saved.getDouble('z')
    }
  }

  const oldWorld = server.getLevel(OLD_WORLD_DIM)
  if (!oldWorld) {
    console.error('[old_world_rules] Dimension ' + OLD_WORLD_DIM + ' not found!')
    return null
  }

  let found = isSafeSpawnColumn(oldWorld, 0, 0)
  const step = 8
  const maxRadius = 256

  for (var r = step; !found && r <= maxRadius; r += step) {
    for (var dx = -r; !found && dx <= r; dx += step) {
      found = isSafeSpawnColumn(oldWorld, dx, -r)
      if (!found) found = isSafeSpawnColumn(oldWorld, dx, r)
    }
    for (var dz = -r + step; !found && dz <= r - step; dz += step) {
      found = isSafeSpawnColumn(oldWorld, -r, dz)
      if (!found) found = isSafeSpawnColumn(oldWorld, r, dz)
    }
  }

  if (!found) {
    oldWorld.getChunk(0, 0)
    var fallbackY = Math.max(64, oldWorld.getHeight(Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, 0, 0))
    found = { x: 0.5, y: fallbackY, z: 0.5 }
    console.warn('[old_world_rules] No ideal dry Beta surface found within radius ' + maxRadius + '; using fallback (' + found.x + ', ' + found.y + ', ' + found.z + ')')
  }

  const tag = data.getCompound('old_world_spawn')
  tag.putDouble('x', found.x)
  tag.putDouble('y', found.y)
  tag.putDouble('z', found.z)
  data.put('old_world_spawn', tag)

  // Mirror verified Beta surface coordinates onto Overworld default spawn so
  // Commoble's Respawn places joining players cleanly with zero flash/suffocation.
  try {
    var overworld = server.getLevel('minecraft:overworld')
    if (overworld) {
      overworld.setDefaultSpawnPos(new BlockPos(Math.floor(found.x), Math.floor(found.y), Math.floor(found.z)), 0.0)
    }
  } catch (err) {
    console.warn('[old_world_rules] Could not sync Overworld default spawn pos: ' + err)
  }

  console.info('[old_world_rules] Computed Old World spawn at (' + found.x + ', ' + found.y + ', ' + found.z + ')')
  return found
}

function isPlayerUnsafe(player) {
  const level = player.level
  const feet = player.blockPosition()
  const head = feet.above()
  const at = level.getBlockState(feet)
  const above = level.getBlockState(head)
  return at.blocksMotion() || !at.fluidState.isEmpty() || above.blocksMotion()
}

function resolveOldWorldRespawnPos(server, player) {
  const oldWorld = server.getLevel(OLD_WORLD_DIM)
  if (!oldWorld) return null

  if (RESPECT_OLD_WORLD_BED && player.persistentData.contains('old_world_bed')) {
    var bed = player.persistentData.getCompound('old_world_bed')
    var bx = bed.getInt('x')
    var by = bed.getInt('y')
    var bz = bed.getInt('z')
    var bedPos = new BlockPos(bx, by, bz)
    oldWorld.getChunk(bx >> 4, bz >> 4)
    var bedState = oldWorld.getBlockState(bedPos)

    if (bedState.block instanceof BedBlock) {
      // Try standing beside the bed first, then on top of the bed.
      var offsets = [
        [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1],
        [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1]
      ]
      for (var i = 0; i < offsets.length; i++) {
        var ox = bx + offsets[i][0]
        var oy = by + offsets[i][1]
        var oz = bz + offsets[i][2]
        var below = oldWorld.getBlockState(new BlockPos(ox, oy - 1, oz))
        var at = oldWorld.getBlockState(new BlockPos(ox, oy, oz))
        var above = oldWorld.getBlockState(new BlockPos(ox, oy + 1, oz))
        if (below.blocksMotion() && !at.blocksMotion() && at.fluidState.isEmpty() && !above.blocksMotion() && above.fluidState.isEmpty()) {
          return { x: ox + 0.5, y: oy, z: oz + 0.5 }
        }
      }
      var onAt = oldWorld.getBlockState(new BlockPos(bx, by + 1, bz))
      var onAbove = oldWorld.getBlockState(new BlockPos(bx, by + 2, bz))
      if (!onAt.blocksMotion() && onAt.fluidState.isEmpty() && !onAbove.blocksMotion()) {
        return { x: bx + 0.5, y: by + 0.6, z: bz + 0.5 }
      }
    } else {
      player.persistentData.remove('old_world_bed')
    }
  }

  return getOrComputeOldWorldSpawn(server)
}

function teleportToOldWorld(server, player, target) {
  const oldWorld = server.getLevel(OLD_WORLD_DIM)
  if (!oldWorld || !target) return
  player.teleportTo(oldWorld, target.x, target.y, target.z, player.yRot, player.xRot)
}

ServerEvents.loaded(event => {
  try {
    getOrComputeOldWorldSpawn(event.server)
  } catch (err) {
    console.error('[old_world_rules] ServerEvents.loaded error: ' + err)
  }
})

PlayerEvents.loggedIn(event => {
  try {
    var player = event.player
    var server = event.server
    if (!player || !player.persistentData) return
    if (player.persistentData.getBoolean('old_world_initialized')) return

    var currentDim = player.level.dimension.toString()
    if (currentDim !== OLD_WORLD_DIM || isPlayerUnsafe(player)) {
      var spawn = getOrComputeOldWorldSpawn(server)
      if (!spawn) return
      teleportToOldWorld(server, player, spawn)
    }
    player.persistentData.putBoolean('old_world_initialized', true)
  } catch (err) {
    console.error('[old_world_rules] PlayerEvents.loggedIn error: ' + err)
  }
})

// The startup Forge listener calls the current server script after respawn.
global.handleOldWorldRespawn = (player, endConquered) => {
  if (!endConquered && !FORCE_OLD_WORLD_ON_DEATH) return
  const server = player.server
  if (!server) return
  const uuid = player.uuid

  // Let the client finish respawning or exiting the End before teleporting.
  server.scheduleInTicks(1, () => {
    try {
      var livePlayer = server.playerList.getPlayer(uuid)
      if (!livePlayer) return

      var currentDim = livePlayer.level.dimension.toString()
      if (endConquered || currentDim !== OLD_WORLD_DIM || isPlayerUnsafe(livePlayer)) {
        teleportToOldWorld(server, livePlayer, resolveOldWorldRespawnPos(server, livePlayer))
      }
    } catch (err) {
      console.error('[old_world_rules] Deferred respawn teleport error: ' + err)
    }
  })
}
