// Old World (Beta 1.7.3) Terrain-Fitting Ancient Stargate Dais & "Auto-Dial Abydos" Pedestal
// Minecraft 1.20.1 / Forge 47.4.32 / SGJourney 0.6.56 / KubeJS 2001.6.5 (Rhino 2001.2.3)
//
// - Runs strictly once per new world (persisted in server.persistentData.ancient_relic_gate).
// - Searches near Old World spawn (old_world_spawn) for a realistic, relatively flat natural site
//   on solid ground (respecting Beta 1.7.3 height limit 128), picks the gentlest open approach
//   facing, feathers uphill edges, and drops deep stone pilings down to solid terrain so nothing
//   floats or cuts jarring cliffs into nearby hills.
// - Hides all dialing/energy logic inside this server script: the player sees only a weathered
//   13x13 overgrown stone dais, a dormant Milky Way Stargate, and a lone pedestal 4 blocks in
//   front bearing an unmarked stone button.
// - Pressing the button triggers a native animated 7-chevron dial sequence to sgjourney:abydos,
//   forcing Abydos's destination gate/region to initialize before chevron 7 locks.
//
// Rhino 2001.2.3 safe: use `var` in loops and top-level Java.loadClass bindings.

const _SG_RL = Java.loadClass('net.minecraft.resources.ResourceLocation')
const _SG_BlockPos = Java.loadClass('net.minecraft.core.BlockPos')
const _SG_Direction = Java.loadClass('net.minecraft.core.Direction')
const _SG_Heightmap = Java.loadClass('net.minecraft.world.level.levelgen.Heightmap')
const _SG_ForgeRegistries = Java.loadClass('net.minecraftforge.registries.ForgeRegistries')
const _SG_BlockStateProps = Java.loadClass('net.minecraft.world.level.block.state.properties.BlockStateProperties')
const _SG_AttachFace = Java.loadClass('net.minecraft.world.level.block.state.properties.AttachFace')
const _SG_ItemStack = Java.loadClass('net.minecraft.world.item.ItemStack')
const _SG_ResourceKey = Java.loadClass('net.minecraft.resources.ResourceKey')
const _SG_Registries = Java.loadClass('net.minecraft.core.registries.Registries')
const _SG_Universe = Java.loadClass('net.povstalec.sgjourney.common.data.Universe')
const _SG_Network = Java.loadClass('net.povstalec.sgjourney.common.data.StargateNetwork')
const _SG_MilkyWayBE = Java.loadClass('net.povstalec.sgjourney.common.block_entities.stargate.MilkyWayStargateEntity')
const _SG_RotatingBE = Java.loadClass('net.povstalec.sgjourney.common.block_entities.stargate.RotatingStargateEntity')
const _SG_Galaxy = Java.loadClass('net.povstalec.sgjourney.common.sgjourney.Galaxy')
const _SG_StargateInfo = Java.loadClass('net.povstalec.sgjourney.common.sgjourney.StargateInfo')

const RELIC_NBT_KEY = 'ancient_relic_gate'
const RELIC_DIM_ID = 'old_world:old_world'
const ABYDOS_DIM_KEY = _SG_ResourceKey.create(_SG_Registries.DIMENSION, new _SG_RL('sgjourney', 'abydos'))
const MILKY_WAY_KEY = _SG_ResourceKey.create(_SG_Galaxy.REGISTRY_KEY, new _SG_RL('sgjourney', 'milky_way'))

// Fallback canonical Milky Way -> Abydos 6-symbol address + Point of Origin (0)
const FALLBACK_ABYDOS_SYMBOLS = [26, 6, 14, 31, 11, 29, 0]
const DIAL_ENERGY_BUFFER = 300000 // Covers 100k interstellar connect + sustain margin
const WATCHDOG_MAX_TICKS = 900    // 45s safety abort if interrupted

const RELIC_SEARCH_MIN_NEAR = 20
const RELIC_SEARCH_RADIUS_NEAR = 84
const RELIC_SEARCH_STEP_NEAR = 8
const RELIC_SEARCH_MIN_FAR = 96
const RELIC_SEARCH_RADIUS_FAR = 160
const RELIC_SEARCH_STEP_FAR = 12
const RELIC_SAMPLE_OFFSETS = [-6, -3, 0, 3, 6]
// Use numeric offsets for terrain math. Rhino exposes Direction values as names.
const RELIC_CARDINAL_DIRS = [
  { name: 'north', x: 0, z: -1 },
  { name: 'south', x: 0, z: 1 },
  { name: 'east', x: 1, z: 0 },
  { name: 'west', x: -1, z: 0 }
]

// Active dialing state machine (single ancient gate instance)
var _relicDial = {
  active: false,
  phase: 'idle',      // 'start_rot' | 'wait_rot' | 'open_chev' | 'close_chev'
  step: 0,
  waitTicks: 0,
  elapsedTicks: 0,
  symbols: null,
  gatePos: null,
  buttonPos: null,
  cooldownUntilTick: 0
}

// ======================================================================
// SHARED HELPERS
// ======================================================================
function _relicHash(x, y, z) {
  var h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0
  h = ((h ^ (h >> 13)) * 1274126177) | 0
  h = h ^ (h >> 16)
  return (h & 0x7fffffff) % 1000
}

function _blockState(id) {
  var b = _SG_ForgeRegistries.BLOCKS.getValue(new _SG_RL(id))
  return b ? b.defaultBlockState() : null
}

function _setBlockIfValid(level, x, y, z, state) {
  if (!state) return
  level.setBlock(new _SG_BlockPos(x, y, z), state, 3)
}

function _blockIdOf(state) {
  if (!state) return ''
  var key = _SG_ForgeRegistries.BLOCKS.getKey(state.block)
  return key ? String(key) : ''
}

function _isSolidNaturalGround(state) {
  if (!state || state.isAir()) return false
  if (!state.blocksMotion()) return false
  if (!state.fluidState.isEmpty()) return false
  var id = _blockIdOf(state)
  if (
    id === 'minecraft:ice' ||
    id === 'minecraft:packed_ice' ||
    id === 'minecraft:blue_ice' ||
    id === 'minecraft:frosted_ice' ||
    id.indexOf('leaves') !== -1 ||
    id.indexOf('_log') !== -1
  ) {
    return false
  }
  return true
}

function _getSurfaceY(level, x, z) {
  level.getChunk(x >> 4, z >> 4)
  return level.getHeight(_SG_Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, x, z)
}

function _getRelicCoords(server) {
  var data = server ? server.persistentData : null
  if (!data || !data.contains(RELIC_NBT_KEY)) return null
  var tag = data.getCompound(RELIC_NBT_KEY)
  if (!tag || !tag.getBoolean('initialized')) return null
  var gatePos = new _SG_BlockPos(tag.getInt('gateX'), tag.getInt('gateY'), tag.getInt('gateZ'))
  var facing = tag.getString('facing')
  var level = server.getLevel(RELIC_DIM_ID)
  // Recover a gate moved one block toward its pedestal without rebuilding the dais.
  if (level && !_getGateBE(level, gatePos)) {
    var direction = _SG_Direction.byName(facing)
    if (direction) {
      var nearby = gatePos.relative(direction)
      if (_getGateBE(level, nearby) && level.getBlockState(nearby).getValue(_SG_BlockStateProps.HORIZONTAL_FACING).equals(direction)) {
        gatePos = nearby
        tag.putInt('gateX', gatePos.x)
        tag.putInt('gateZ', gatePos.z)
        data.put(RELIC_NBT_KEY, tag)
        console.info('[ancient_relic] Recovered gate position at ' + gatePos)
      }
    }
  }
  return {
    gatePos: gatePos,
    buttonPos: new _SG_BlockPos(tag.getInt('btnX'), tag.getInt('btnY'), tag.getInt('btnZ')),
    facing: facing
  }
}

function _getGateBE(level, pos) {
  if (!level || !pos) return null
  level.getChunk(pos.x >> 4, pos.z >> 4)
  var be = level.getBlockEntity(pos)
  if (be != null && be instanceof _SG_MilkyWayBE) return be
  return null
}

function _whisper(player, text) {
  if (!player) return
  player.displayClientMessage(Component.literal(text).italic().gray(), true)
}

function _spawnRelicParticles(server, pos, count) {
  server.runCommandSilent(
    'execute in ' + RELIC_DIM_ID + ' run particle minecraft:enchant ' +
    (pos.x + 0.5) + ' ' + (pos.y + 1.1) + ' ' + (pos.z + 0.5) +
    ' 0.35 0.4 0.35 0.02 ' + count + ' normal'
  )
}

function _playRelicSound(level, pos, soundId, volume, pitch) {
  level.server.runCommandSilent(
    'execute in ' + RELIC_DIM_ID + ' run playsound ' + soundId + ' block @a ' +
    (pos.x + 0.5) + ' ' + (pos.y + 0.5) + ' ' + (pos.z + 0.5) + ' ' + volume + ' ' + pitch
  )
}

function _sortNumbers(arr) {
  arr.sort(function (a, b) { return a - b })
  return arr
}

// ======================================================================
// PART 1: TERRAIN-FITTING ONE-TIME SITE SELECTION & DAIS GENERATION
// ======================================================================
function _evaluateCandidateSite(level, cx, cz, originX, originZ, maxSpread) {
  var minY = 9999
  var maxY = -9999
  var i = 0
  var j = 0

  for (i = 0; i < RELIC_SAMPLE_OFFSETS.length; i++) {
    for (j = 0; j < RELIC_SAMPLE_OFFSETS.length; j++) {
      var sx = cx + RELIC_SAMPLE_OFFSETS[i]
      var sz = cz + RELIC_SAMPLE_OFFSETS[j]
      var sy = _getSurfaceY(level, sx, sz)
      // Old World Beta 1.7.3 height limit is 128 — keep ring well below Y=127
      if (sy < 63 || sy > 112) return null
      var below = level.getBlockState(new _SG_BlockPos(sx, sy - 1, sz))
      if (!_isSolidNaturalGround(below)) return null
      if (sy < minY) minY = sy
      if (sy > maxY) maxY = sy
    }
  }

  var spread = maxY - minY
  if (spread > maxSpread) return null

  var ox = cx - originX
  var oz = cz - originZ
  var dist = Math.sqrt(ox * ox + oz * oz)
  var score = spread * 12 + dist * 0.12
  return { cx: cx, cz: cz, spread: spread, score: score }
}

function _searchRing(level, originX, originZ, minR, maxR, step, maxSpread) {
  var best = null
  var r = minR
  for (r = minR; r <= maxR; r += step) {
    if (r === 0) {
      var c0 = _evaluateCandidateSite(level, originX, originZ, originX, originZ, maxSpread)
      if (c0 && (!best || c0.score < best.score)) best = c0
      continue
    }
    var d = 0
    for (d = -r; d <= r; d += step) {
      var pts = [
        [originX + d, originZ - r], [originX + d, originZ + r],
        [originX - r, originZ + d], [originX + r, originZ + d]
      ]
      var k = 0
      for (k = 0; k < pts.length; k++) {
        var cand = _evaluateCandidateSite(level, pts[k][0], pts[k][1], originX, originZ, maxSpread)
        if (cand && (!best || cand.score < best.score)) best = cand
      }
    }
    if (best && best.spread <= 2 && r >= 44) return best
  }
  return best
}

function _findBestRelicSite(level, originX, originZ) {
  var passes = [5, 8, 12]
  var p = 0
  var best = null

  for (p = 0; p < passes.length; p++) {
    best = _searchRing(level, originX, originZ, RELIC_SEARCH_MIN_NEAR, RELIC_SEARCH_RADIUS_NEAR, RELIC_SEARCH_STEP_NEAR, passes[p])
    if (best) return best
    best = _searchRing(level, originX, originZ, RELIC_SEARCH_MIN_FAR, RELIC_SEARCH_RADIUS_FAR, RELIC_SEARCH_STEP_FAR, passes[p])
    if (best) return best
  }

  return { cx: originX + 24, cz: originZ, spread: 99, score: 9999 }
}

function _chooseBestFacing(level, cx, cz, baseY) {
  var bestDir = RELIC_CARDINAL_DIRS[0]
  var bestPenalty = 999999
  var i = 0

  for (i = 0; i < RELIC_CARDINAL_DIRS.length; i++) {
    var dir = RELIC_CARDINAL_DIRS[i]
    var fx = dir.x
    var fz = dir.z
    var penalty = 0
    var dist = 4
    for (dist = 4; dist <= 7; dist++) {
      var side = -1
      for (side = -1; side <= 1; side++) {
        var sx = cx + fx * dist + (-fz) * side
        var sz = cz + fz * dist + fx * side
        var sy = _getSurfaceY(level, sx, sz) - 1
        var diff = sy - baseY
        if (diff > 0) {
          penalty += diff * 8 // Strongly avoid facing straight into a hillside
        } else {
          penalty += Math.abs(diff) * 2
        }
        var ground = level.getBlockState(new _SG_BlockPos(sx, sy, sz))
        if (!_isSolidNaturalGround(ground)) {
          penalty += 15
        }
      }
    }
    if (penalty < bestPenalty) {
      bestPenalty = penalty
      bestDir = dir
    }
  }
  return bestDir
}

function _pickWeatheredStone(x, y, z) {
  var h = _relicHash(x, y, z) % 100
  if (h < 38) return _blockState('minecraft:stone_bricks')
  if (h < 68) return _blockState('minecraft:mossy_stone_bricks')
  if (h < 84) return _blockState('minecraft:cracked_stone_bricks')
  if (h < 94) return _blockState('minecraft:mossy_cobblestone')
  return _blockState('minecraft:cobblestone')
}

function _pickRimSlab(x, y, z) {
  var h = _relicHash(x, y, z) % 100
  if (h < 50) return _blockState('minecraft:mossy_stone_brick_slab')
  if (h < 82) return _blockState('minecraft:stone_brick_slab')
  return _blockState('minecraft:cobblestone_slab')
}

function _buildPilings(level, x, startY, z) {
  var depth = 0
  for (depth = 1; depth <= 10; depth++) {
    var py = startY - depth
    if (py <= level.minBuildHeight) break
    var pos = new _SG_BlockPos(x, py, z)
    var existing = level.getBlockState(pos)
    if (_isSolidNaturalGround(existing)) break
    _setBlockIfValid(level, x, py, z, _pickWeatheredStone(x, py, z))
  }
}

function _clearRelicColumn(level, x, fromY, toY, z) {
  var air = _blockState('minecraft:air')
  var cy = fromY
  for (cy = fromY; cy <= toY; cy++) {
    _setBlockIfValid(level, x, cy, z, air)
  }
}

function _featherOuterEdge(level, x, baseY, z) {
  var surfY = _getSurfaceY(level, x, z) - 1
  if (surfY <= baseY) return
  var heightAbove = surfY - baseY
  if (heightAbove <= 3) {
    // Taper small uphill bumps 1 block above baseY so edges blend organically
    var targetY = baseY + Math.min(heightAbove, 1)
    var air = _blockState('minecraft:air')
    var cy = targetY + 1
    for (cy = targetY + 1; cy <= surfY + 3; cy++) {
      var st = level.getBlockState(new _SG_BlockPos(x, cy, z))
      if (!st.isAir() && _blockIdOf(st).indexOf('stargate') === -1) {
        _setBlockIfValid(level, x, cy, z, air)
      }
    }
    var h = _relicHash(x, targetY, z) % 100
    if (h < 40) {
      _setBlockIfValid(level, x, targetY, z, _blockState('minecraft:mossy_cobblestone'))
    } else {
      _setBlockIfValid(level, x, targetY, z, _blockState('minecraft:grass_block'))
    }
  }
}

function _getOldWorldOrigin(server) {
  var data = server ? server.persistentData : null
  if (data && data.contains('old_world_spawn')) {
    var sp = data.getCompound('old_world_spawn')
    return { x: Math.floor(sp.getDouble('x')), z: Math.floor(sp.getDouble('z')) }
  }
  return { x: 0, z: 0 }
}

function _buildAncientRelic(server) {
  var oldWorld = server.getLevel(RELIC_DIM_ID)
  if (!oldWorld) {
    console.error('[ancient_relic] Dimension ' + RELIC_DIM_ID + ' not found')
    return false
  }

  var origin = _getOldWorldOrigin(server)
  var site = _findBestRelicSite(oldWorld, origin.x, origin.z)
  var cx = site.cx
  var cz = site.cz

  // Compute median terrain height inside the core 7x7 footprint so the dais hugs the slope
  var sampleHeights = []
  var sx = -3
  var sz = -3
  for (sx = -3; sx <= 3; sx += 2) {
    for (sz = -3; sz <= 3; sz += 2) {
      sampleHeights.push(_getSurfaceY(oldWorld, cx + sx, cz + sz) - 1)
    }
  }
  _sortNumbers(sampleHeights)
  var baseY = Math.max(62, Math.min(112, sampleHeights[Math.floor(sampleHeights.length / 2)]))
  var direction = _chooseBestFacing(oldWorld, cx, cz, baseY)
  var facing = _SG_Direction.byName(direction.name)
  var fx = direction.x
  var fz = direction.z
  var rx = -fz // Perpendicular right vector
  var rz = fx

  // 1. Pre-load chunks around footprint
  var lx = -9
  var lz = -9
  for (lx = -9; lx <= 9; lx += 8) {
    for (lz = -9; lz <= 9; lz += 8) {
      oldWorld.getChunk((cx + lx) >> 4, (cz + lz) >> 4)
    }
  }

  // 2. Irregular overgrown 13x13 chamfered dais + deep pilings + gentle edge feathering
  var dx = -6
  var dz = -6
  var air = _blockState('minecraft:air')
  var chiseled = _blockState('minecraft:chiseled_stone_bricks')
  var mossCarpet = _blockState('minecraft:moss_carpet')
  var fern = _blockState('minecraft:fern')
  var grass = _blockState('minecraft:grass')
  var wallState = _blockState('minecraft:mossy_stone_brick_wall')

  for (dx = -7; dx <= 7; dx++) {
    for (dz = -7; dz <= 7; dz++) {
      var wx = cx + dx
      var wz = cz + dz
      var manhattan = Math.abs(dx) + Math.abs(dz)
      var cheb = Math.max(Math.abs(dx), Math.abs(dz))

      // Outer halo (1 block past dais): feather uphill edges softly
      if (cheb === 7 || manhattan === 10) {
        if (manhattan <= 10) {
          _featherOuterEdge(oldWorld, wx, baseY, wz)
        }
        continue
      }

      if (cheb > 6 || manhattan > 9) continue

      var isOuterRim = (cheb === 6 || manhattan === 9)
      var h = _relicHash(wx, baseY, wz) % 100

      // Erode sparse outer rim stones for a realistic ruin silhouette
      if (isOuterRim && h < 28) {
        _featherOuterEdge(oldWorld, wx, baseY, wz)
        continue
      }

      // Clear canopy/terrain directly above the dais
      _clearRelicColumn(oldWorld, wx, baseY + 1, baseY + 9, wz)

      if (isOuterRim && h < 66) {
        // Low slab step-down along outer edge
        _buildPilings(oldWorld, wx, baseY, wz)
        _setBlockIfValid(oldWorld, wx, baseY, wz, _pickRimSlab(wx, baseY, wz))
      } else {
        _buildPilings(oldWorld, wx, baseY, wz)
        _setBlockIfValid(oldWorld, wx, baseY, wz, _pickWeatheredStone(wx, baseY, wz))

        // Subtle moss/fern overgrowth away from center walkway
        if (manhattan > 2 && h >= 82 && h < 91) {
          _setBlockIfValid(oldWorld, wx, baseY + 1, wz, mossCarpet)
        } else if (isOuterRim && h >= 91 && h < 96) {
          _setBlockIfValid(oldWorld, wx, baseY + 1, wz, fern)
        } else if (isOuterRim && h >= 96) {
          _setBlockIfValid(oldWorld, wx, baseY + 1, wz, grass)
        }
      }
    }
  }

  // 3. Raised plinth for the Milky Way Stargate (2 blocks back from dais center)
  var gateX = cx - fx * 2
  var gateZ = cz - fz * 2
  var gateY = baseY + 1
  var pxOff = -2
  var pfOff = -1
  for (pxOff = -2; pxOff <= 2; pxOff++) {
    for (pfOff = -1; pfOff <= 1; pfOff++) {
      var gx = gateX + rx * pxOff + fx * pfOff
      var gz = gateZ + rz * pxOff + fz * pfOff
      _buildPilings(oldWorld, gx, baseY, gz)
      var plinthBlock = (Math.abs(pxOff) <= 1 && pfOff === 0) ? chiseled : _pickWeatheredStone(gx, baseY, gz)
      _setBlockIfValid(oldWorld, gx, baseY, gz, plinthBlock)
      // Ensure gate plane & approach immediately clear
      _clearRelicColumn(oldWorld, gx, baseY + 1, baseY + 9, gz)
    }
  }

  // Center leading seam stones from gate plinth to pedestal
  var sDist = 1
  for (sDist = 1; sDist <= 3; sDist++) {
    var lxS = gateX + fx * sDist
    var lzS = gateZ + fz * sDist
    _setBlockIfValid(oldWorld, lxS, baseY, lzS, (sDist % 2 === 0) ? chiseled : _blockState('minecraft:mossy_stone_bricks'))
    _setBlockIfValid(oldWorld, lxS, baseY + 1, lzS, air)
  }

  // Broken low flank pillars (left & right of the gate for ancient framing)
  var sideSigns = [-1, 1]
  var si = 0
  for (si = 0; si < sideSigns.length; si++) {
    var sign = sideSigns[si]
    var flx = gateX + rx * (sign * 4) + fx
    var flz = gateZ + rz * (sign * 4) + fz
    _buildPilings(oldWorld, flx, baseY, flz)
    _setBlockIfValid(oldWorld, flx, baseY, flz, _blockState('minecraft:mossy_stone_bricks'))
    _setBlockIfValid(oldWorld, flx, baseY + 1, flz, chiseled)
    _setBlockIfValid(oldWorld, flx, baseY + 2, flz, wallState)
    if (sign === 1) {
      _setBlockIfValid(oldWorld, flx, baseY + 3, flz, wallState)
    }
  }

  // 4. Pedestal 4 blocks in front of the Stargate + unmarked stone button
  var btnX = gateX + fx * 4
  var btnZ = gateZ + fz * 4
  var btnY = baseY + 2
  _buildPilings(oldWorld, btnX, baseY, btnZ)
  _setBlockIfValid(oldWorld, btnX, baseY, btnZ, _blockState('minecraft:mossy_stone_bricks'))
  _setBlockIfValid(oldWorld, btnX, baseY + 1, btnZ, chiseled)
  _clearRelicColumn(oldWorld, btnX, baseY + 2, baseY + 5, btnZ)

  var btnState = _blockState('minecraft:stone_button')
    .setValue(_SG_BlockStateProps.ATTACH_FACE, _SG_AttachFace.FLOOR)
    .setValue(_SG_BlockStateProps.HORIZONTAL_FACING, facing.getOpposite())
  var buttonPos = new _SG_BlockPos(btnX, btnY, btnZ)
  oldWorld.setBlock(buttonPos, btnState, 3)
  if (_blockIdOf(oldWorld.getBlockState(buttonPos)) !== 'minecraft:stone_button') {
    console.error('[ancient_relic] Failed to place pedestal button at ' + buttonPos)
    return false
  }

  // 5. Place the Milky Way Stargate & initialize its ring parts + network registration
  var gatePos = new _SG_BlockPos(gateX, gateY, gateZ)
  var gateBlock = _SG_ForgeRegistries.BLOCKS.getValue(new _SG_RL('sgjourney', 'milky_way_stargate'))
  if (!gateBlock) {
    console.error('[ancient_relic] Block sgjourney:milky_way_stargate not found!')
    return false
  }
  var gateState = gateBlock.defaultBlockState().setValue(_SG_BlockStateProps.HORIZONTAL_FACING, facing)
  if (!oldWorld.setBlock(gatePos, gateState, 3)) return false

  // Invoke native setPlacedBy so SGJourney spawns all ring multiblock parts automatically
  gateBlock.setPlacedBy(oldWorld, gatePos, gateState, null, _SG_ItemStack.EMPTY)

  var gateBE = _getGateBE(oldWorld, gatePos)
  if (!gateBE) {
    console.error('[ancient_relic] MilkyWayStargateEntity missing at ' + gatePos)
    return false
  }
  gateBE.generate()
  _SG_Network.get(server).updateStargateEntityInNetwork(gateBE)

  // 6. Persist exact coords once forever
  var tag = server.persistentData.getCompound(RELIC_NBT_KEY)
  tag.putBoolean('initialized', true)
  tag.putInt('gateX', gateX)
  tag.putInt('gateY', gateY)
  tag.putInt('gateZ', gateZ)
  tag.putInt('btnX', btnX)
  tag.putInt('btnY', btnY)
  tag.putInt('btnZ', btnZ)
  tag.putString('facing', direction.name)
  server.persistentData.put(RELIC_NBT_KEY, tag)

  console.info(
    '[ancient_relic] Placed weathered Milky Way Stargate dais in ' + RELIC_DIM_ID +
    ' at (' + gateX + ', ' + gateY + ', ' + gateZ +
    ') facing=' + direction.name + ' (spread=' + site.spread + ') | pedestal button at (' +
    btnX + ', ' + btnY + ', ' + btnZ + ')'
  )
  return true
}

function _ensureRelic(server) {
  var coords = _getRelicCoords(server)
  if (coords) return coords
  try {
    return _buildAncientRelic(server) ? _getRelicCoords(server) : null
  } catch (err) {
    console.error('[ancient_relic] Generation error: ' + err)
    return null
  }
}

ServerEvents.loaded(event => {
  var server = event.server
  if (!server) return
  var existing = _getRelicCoords(server)
  if (existing != null) {
    console.info(
      '[ancient_relic] Existing old_world relic gate at (' +
      existing.gatePos.x + ', ' + existing.gatePos.y + ', ' + existing.gatePos.z +
      ') facing=' + existing.facing + ' | button at (' +
      existing.buttonPos.x + ', ' + existing.buttonPos.y + ', ' + existing.buttonPos.z + ')'
    )
    return
  }

  // Delay 60 ticks so old_world_rules.js computes old_world_spawn first
  server.scheduleInTicks(60, function () {
    _ensureRelic(server)
  })
})

ServerEvents.commandRegistry(event => {
  var Commands = event.commands
  event.register(
    Commands.literal('relic_locate')
      .requires(function (src) { return src.hasPermission(2) })
      .executes(function (ctx) {
        var coords = _ensureRelic(ctx.source.server)
        if (!coords) {
          ctx.source.sendFailure(Component.literal('[ancient_relic] Failed to initialize relic gate.'))
          return 0
        }
        ctx.source.sendSuccess(function () {
          return Component.literal(
            'Ancient Gate (old_world): ' + coords.gatePos.x + ' ' + coords.gatePos.y + ' ' + coords.gatePos.z +
            ' (facing ' + coords.facing + ') | Button: ' +
            coords.buttonPos.x + ' ' + coords.buttonPos.y + ' ' + coords.buttonPos.z
          )
        }, false)
        return 1
      })
  )
})

// ======================================================================
// PART 2: AUTO-DIAL ABYDOS PEDESTAL BUTTON & NATIVE ANIMATED DIALER
// ======================================================================
function _prepareAbydosDestination(server) {
  var universe = _SG_Universe.get(server)
  var network = _SG_Network.get(server)
  var abydosLevel = server.getLevel('sgjourney:abydos')

  if (abydosLevel) {
    try {
      var regionKey = universe.getAddressRegionKeyFromDimension(ABYDOS_DIM_KEY)
      if (regionKey == null || !network.hasStargatesInRegion(regionKey)) {
        _SG_Network.findStargatesInLevel(abydosLevel)
      }
    } catch (initErr) {
      console.warn('[ancient_relic] Abydos pre-init warning: ' + initErr)
    }
  } else {
    console.warn('[ancient_relic] sgjourney:abydos level not found on server')
  }

  var symbols = []
  try {
    var addr = universe.getAddressInGalaxyFromDimension(MILKY_WAY_KEY, ABYDOS_DIM_KEY)
    if (addr != null && !addr.isEmpty()) {
      var arr = addr.toArray()
      for (var i = 0; i < arr.length; i++) {
        symbols.push(Number(arr[i]))
      }
      symbols.push(0) // 7th symbol: Point of Origin
    }
  } catch (err) {
    console.warn('[ancient_relic] Falling back to canonical Abydos address: ' + err)
  }

  return symbols.length === 7 ? symbols : FALLBACK_ABYDOS_SYMBOLS.slice()
}

function _abortDial(gate) {
  if (gate) {
    try {
      gate.resetStargate(_SG_StargateInfo.Feedback.NONE)
    } catch (e) {}
  }
  _relicDial.active = false
  _relicDial.phase = 'idle'
  _relicDial.step = 0
  _relicDial.waitTicks = 0
  _relicDial.elapsedTicks = 0
  _relicDial.symbols = null
}

BlockEvents.rightClicked('minecraft:stone_button', event => {
  var level = event.level
  if (level.isClientSide()) return
  if (level.dimension.toString() !== RELIC_DIM_ID) return

  var server = level.server
  var coords = _getRelicCoords(server)
  if (!coords) return

  var clicked = event.block.pos
  if (clicked.x !== coords.buttonPos.x || clicked.y !== coords.buttonPos.y || clicked.z !== coords.buttonPos.z) return

  var player = event.player
  var now = server.tickCount

  // Anti-spam & active-sequence guards
  if (_relicDial.active) {
    _playRelicSound(level, clicked, 'minecraft:block.amethyst_cluster.hit', 0.45, 0.55)
    _whisper(player, 'Stone grinds against stone. It does not answer twice.')
    return
  }
  if (now < _relicDial.cooldownUntilTick) {
    _whisper(player, 'The mechanism settles into silence.')
    return
  }

  var gate = _getGateBE(level, coords.gatePos)
  if (!gate) {
    _whisper(player, 'Nothing stirs beneath the moss.')
    return
  }

  if (gate.isConnected() || gate.isWormholeOpen()) {
    _playRelicSound(level, clicked, 'minecraft:block.beacon.ambient', 0.5, 0.7)
    _whisper(player, 'The surface trembles, already open.')
    return
  }

  // A failed dial from an earlier version can leave all seven symbols saved.
  // Allow the next press to reset that completed address and retry.
  if (gate.isRotating() || (gate.isDialing() && !gate.getAddress().hasPointOfOrigin())) {
    _whisper(player, 'The inner ring is already turning.')
    return
  }

  if (gate.getChevronsEngaged() > 0) {
    gate.resetStargate(_SG_StargateInfo.Feedback.NONE)
  }
  gate.generateEnergy(DIAL_ENERGY_BUFFER)

  var symbols = _prepareAbydosDestination(server)

  _relicDial.active = true
  _relicDial.phase = 'start_rot'
  _relicDial.step = 0
  _relicDial.waitTicks = 8
  _relicDial.elapsedTicks = 0
  _relicDial.symbols = symbols
  _relicDial.gatePos = coords.gatePos
  _relicDial.buttonPos = coords.buttonPos
  _relicDial.cooldownUntilTick = now + 100

  _playRelicSound(level, clicked, 'minecraft:block.respawn_anchor.charge', 0.65, 0.5)
  _spawnRelicParticles(server, clicked, 18)
  _whisper(player, 'Something deep beneath the stone awakens...')
})

ServerEvents.tick(event => {
  if (!_relicDial.active) return

  var server = event.server
  var oldWorld = server.getLevel(RELIC_DIM_ID)
  if (!oldWorld) return
  _relicDial.elapsedTicks++

  var gate = _getGateBE(oldWorld, _relicDial.gatePos)
  if (!gate || _relicDial.elapsedTicks > WATCHDOG_MAX_TICKS) {
    _abortDial(gate)
    return
  }

  // Sustain hidden internal energy buffer during sequence
  gate.generateEnergy(2000)

  if (_relicDial.waitTicks > 0) {
    _relicDial.waitTicks--
    return
  }

  var sym = _relicDial.symbols[_relicDial.step]

  if (_relicDial.phase === 'start_rot') {
    var dir = _SG_RotatingBE.alternatingDirectionClockwise(_relicDial.step)
    gate.startRotation(sym, dir)
    _relicDial.phase = 'wait_rot'
    _relicDial.waitTicks = 4
    return
  }

  if (_relicDial.phase === 'wait_rot') {
    if (gate.isRotating()) return
    _relicDial.phase = 'open_chev'
    _relicDial.waitTicks = 6
    return
  }

  if (_relicDial.phase === 'open_chev') {
    gate.openChevron()
    _spawnRelicParticles(server, _relicDial.buttonPos, 6)
    _relicDial.phase = 'close_chev'
    _relicDial.waitTicks = 18
    return
  }

  if (_relicDial.phase === 'close_chev') {
    // The Milky Way gate encodes on close and dials on the point of origin.
    // Calling encodeChevron first makes the close reject the duplicate symbol.
    var result = gate.closeChevron()
    if (result.feedback().isError()) {
      console.warn('[ancient_relic] Dial failed at symbol ' + sym + ': ' + result)
      _abortDial(gate)
      return
    }
    _relicDial.step++

    if (_relicDial.step >= _relicDial.symbols.length) {
      _relicDial.active = false
      _relicDial.phase = 'idle'
      _relicDial.cooldownUntilTick = server.tickCount + 120
    } else {
      _relicDial.phase = 'start_rot'
      _relicDial.waitTicks = 10
    }
  }
})
