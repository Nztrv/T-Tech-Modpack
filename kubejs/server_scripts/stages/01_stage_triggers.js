// Automatic progression stage grant triggers for Stone -> Copper -> Bronze -> Iron Age.

function grantStageWithNotice(player, stage, titleText, chatText, color) {
  if (AStages.playerHasStage(stage, player)) return false
  AStages.addStageToPlayer(stage, player)
  if (chatText) {
    player.tell(Text.of(chatText).color(color || 'gold'))
  }
  if (titleText) {
    var server = player.server
    if (server) {
      server.runCommandSilent(
        'title ' + player.username + ' title {"text":"' + titleText + '","color":"' + (color || 'gold') + '","bold":true}'
      )
    }
  }
  return true
}

function playerHasItemInInventory(player, itemId) {
  const inv = player.inventory
  for (var i = 0; i < inv.containerSize; i++) {
    var stack = inv.getItem(i)
    if (!stack.isEmpty() && stack.id === itemId) return true
  }
  return false
}

PlayerEvents.inventoryChanged(event => {
  try {
    var player = event.player
    if (!player || player.level.isClientSide()) return
    var itemId = event.item.id

    if (itemId === 'minecraft:copper_ingot') {
      grantStageWithNotice(
        player,
        'copper_age',
        'Copper Age Unlocked!',
        '[Progression] You have entered the Copper Age! Copper tools, weapons, hoppers, lanterns, and cooking pots are now unlocked.',
        'gold'
      )
      return
    }

    if (itemId === 'ytech:bronze_ingot') {
      if (!AStages.playerHasStage('copper_age', player)) {
        AStages.addStageToPlayer('copper_age', player)
      }
      grantStageWithNotice(
        player,
        'bronze_age',
        'Bronze Age Unlocked!',
        '[Progression] You have entered the Bronze Age! Bronze gear is unlocked and Iron Ore is now visible underground.',
        'yellow'
      )
      return
    }

    if (itemId === 'minecraft:iron_ingot') {
      var hasBronzeStage = AStages.playerHasStage('bronze_age', player)
      var hasBronzePick = playerHasItemInInventory(player, 'ytech:bronze_pickaxe')
      if (hasBronzeStage || hasBronzePick) {
        if (!AStages.playerHasStage('copper_age', player)) {
          AStages.addStageToPlayer('copper_age', player)
        }
        if (!AStages.playerHasStage('bronze_age', player)) {
          AStages.addStageToPlayer('bronze_age', player)
        }
        grantStageWithNotice(
          player,
          'iron_age',
          'Iron Age Unlocked!',
          '[Progression] You have entered the Iron Age! Iron & Gold tools, armor, furnaces, and weapons are now unlocked.',
          'aqua'
        )
      }
    }
  } catch (err) {
    console.error('[stages] inventoryChanged trigger error: ' + err)
  }
})
