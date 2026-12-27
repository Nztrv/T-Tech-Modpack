// Client-only Forge event hooks to refresh JEI recipe/category visibility
// whenever AStages syncs stages or restrictions to the client.

if (Platform.isClientEnvironment()) {
  try {
    ForgeEvents.onEvent('com.alessandro.astages.api.event.sync.ClientSynchronizeStagesEvent', () => {
      if (global.scheduleJeiStageSync) global.scheduleJeiStageSync(3)
    })

    ForgeEvents.onEvent('com.alessandro.astages.api.event.update.ClientRecipeUpdateEvent', () => {
      if (global.scheduleJeiStageSync) global.scheduleJeiStageSync(3)
    })

    ForgeEvents.onEvent('com.alessandro.astages.api.event.update.ClientItemUpdateEvent', () => {
      if (global.scheduleJeiStageSync) global.scheduleJeiStageSync(3)
    })

    console.info('[jei_stage_sync_hook] Registered AStages client sync listeners')
  } catch (err) {
    console.error('[jei_stage_sync_hook] Failed to register client sync listeners: ' + err)
  }
}
