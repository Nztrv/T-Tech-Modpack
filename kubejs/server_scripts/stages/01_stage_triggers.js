// Stage progression is now manual / FTB Quests only (no automatic pickup triggers).
// This handler only strips deprecated legacy stages from players loading older saves.

const LEGACY_REMOVED_STAGES = ['copper_age', 'iron_age', 'late_ages']

PlayerEvents.loggedIn(event => {
  try {
    var player = event.player
    if (!player || player.level.isClientSide()) return

    var removed = []
    for (var i = 0; i < LEGACY_REMOVED_STAGES.length; i++) {
      var stage = LEGACY_REMOVED_STAGES[i]
      if (AStages.playerHasStage(stage, player)) {
        AStages.removeStageFromPlayer(stage, player)
        removed.push(stage)
      }
    }

    if (removed.length > 0) {
      console.info('[stages] Removed legacy stages from ' + player.username + ': ' + removed.join(', '))
    }
  } catch (err) {
    console.error('[stages] legacy stage cleanup error: ' + err)
  }
})
