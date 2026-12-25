// Workaround for FTB Chunks 2001.3.9 race condition on world join:
// Initial spawn chunk packets can arrive and run ChunkUpdateTask on MAP_EXECUTOR
// before MapManager is initialized (delayed by JEI startup on the render thread),
// causing those spawn chunks to be silently dropped from the map.
// After login, wait for MapManager to be ready and re-queue all currently loaded
// chunks around the player.

const MapManager = Java.loadClass('dev.ftb.mods.ftbchunks.client.map.MapManager')
const FTBChunksClient = Java.loadClass('dev.ftb.mods.ftbchunks.client.FTBChunksClient')
const ChunkUpdateTask = Java.loadClass('dev.ftb.mods.ftbchunks.client.map.ChunkUpdateTask')
const ChunkPos = Java.loadClass('net.minecraft.world.level.ChunkPos')
const ChunkStatus = Java.loadClass('net.minecraft.world.level.chunk.ChunkStatus')
const EmptyLevelChunk = Java.loadClass('net.minecraft.world.level.chunk.EmptyLevelChunk')

let pendingTicks = -1
let retriesLeft = 0

ClientEvents.loggedIn(() => {
  pendingTicks = 40
  retriesLeft = 10
})

ClientEvents.loggedOut(() => {
  pendingTicks = -1
  retriesLeft = 0
})

ClientEvents.tick(() => {
  if (pendingTicks < 0) return

  if (pendingTicks > 0) {
    pendingTicks--
    return
  }

  try {
    // Rhino can redeclare block-scoped bindings inside try on repeated ticks.
    var localPlayer = Client.player
    var clientLevel = Client.level
    var manager = MapManager.getInstance().orElse(null)

    if (!localPlayer || !clientLevel || !manager || manager.isInvalid()) {
      if (retriesLeft > 0) {
        retriesLeft--
        pendingTicks = 20
      } else {
        pendingTicks = -1
        console.warn('[ftbchunks_spawn_fix] Gave up waiting for FTB Chunks MapManager')
      }
      return
    }

    pendingTicks = -1
    retriesLeft = 0

    var px = Math.floor(localPlayer.x) >> 4
    var pz = Math.floor(localPlayer.z) >> 4

    var radius = 12
    try {
      var configured = Client.options.renderDistance().get()
      if (configured >= 8 && configured <= 20) {
        radius = configured
      } else if (configured < 8) {
        radius = 8
      } else {
        radius = 20
      }
    } catch (e) {
      radius = 12
    }

    var queued = 0
    for (var cx = px - radius; cx <= px + radius; cx++) {
      for (var cz = pz - radius; cz <= pz + radius; cz++) {
        var chunk = clientLevel.getChunk(cx, cz, ChunkStatus.FULL, false)
        if (chunk != null && !(chunk instanceof EmptyLevelChunk)) {
          FTBChunksClient.INSTANCE.queueOrExecute(
            new ChunkUpdateTask(manager, clientLevel, chunk, new ChunkPos(cx, cz))
          )
          queued++
        }
      }
    }

    console.info(`[ftbchunks_spawn_fix] Re-queued ${queued} loaded chunks around (${px}, ${pz}) with radius ${radius}`)
  } catch (err) {
    pendingTicks = -1
    retriesLeft = 0
    console.error('[ftbchunks_spawn_fix] ' + err)
  }
})
