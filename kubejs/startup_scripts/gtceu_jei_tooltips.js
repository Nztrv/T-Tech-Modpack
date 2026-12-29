// LDLib's GregTech recipe slots can supply a displayed stack but no tooltip
// lines. Restore the normal item tooltip before Forge builds its components.
if (Platform.isClientEnvironment()) {
  var GTTooltipMinecraft = Java.loadClass('net.minecraft.client.Minecraft')
  var GTTooltipScreen = Java.loadClass('net.minecraft.client.gui.screens.Screen')
  var GTTooltipRecipesGui = Java.loadClass('mezz.jei.api.runtime.IRecipesGui')
  var GTTooltipEither = Java.loadClass('com.mojang.datafixers.util.Either')

  ForgeEvents.onEvent('net.minecraftforge.client.event.RenderTooltipEvent$GatherComponents', event => {
    const lines = event.getTooltipElements()
    if (!lines.isEmpty()) return

    const stack = event.getItemStack()
    if (stack.isEmpty() || stack.getIdLocation().getNamespace() !== 'gtceu') return

    const client = GTTooltipMinecraft.getInstance()
    if (!(client.screen instanceof GTTooltipRecipesGui)) return

    const tooltip = GTTooltipScreen.getTooltipFromItem(client, stack)
    for (let i = 0; i < tooltip.size(); i++) {
      lines.add(GTTooltipEither.left(tooltip.get(i)))
    }
  })
}
