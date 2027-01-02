// Forge event hooks for Bronze-Age Abydos Cursed Pyramid encounter (1.20.1 / Cataclysm 3.31)
// KubeJS exposes ForgeEvents only in startup scripts.
//
// 1. MobEffectEvent$Applicable:
//    Blocks cataclysm:stun (freezes movement/actions) and cataclysm:curse_of_desert
//    (scrambles movement controls) from being applied to players.
// 2. ProjectileImpactEvent:
//    Bypasses Ancient Remnant's hardcoded AbstractArrow immunity and Kobolediator / Wadjet
//    frontal projectile deflection while respecting sleeping / invulnerable states.
//    Uses playerAttack(owner) so killedByPlayer() loot (kubejs:remnant_sigil) still drops.
//
// Rhino 2001.2.3 safe: top-level Java.loadClass bindings and no block-scoped loop vars.

const _CatHookPlayer = Java.loadClass('net.minecraft.world.entity.player.Player')
const _CatHookLivingEntity = Java.loadClass('net.minecraft.world.entity.LivingEntity')
const _CatHookAbstractArrow = Java.loadClass('net.minecraft.world.entity.projectile.AbstractArrow')
const _CatHookEntityHitResult = Java.loadClass('net.minecraft.world.phys.EntityHitResult')
const _CatHookForgeRegistries = Java.loadClass('net.minecraftforge.registries.ForgeRegistries')
const _CatHookEventResult = Java.loadClass('net.minecraftforge.eventbus.api.Event$Result')
const _CatHookImpactResult = Java.loadClass('net.minecraftforge.event.entity.ProjectileImpactEvent$ImpactResult')

ForgeEvents.onEvent('net.minecraftforge.event.entity.living.MobEffectEvent$Applicable', event => {
  try {
    var entity = event.getEntity()
    if (entity == null || entity.level() == null || entity.level().isClientSide()) return
    if (!(entity instanceof _CatHookPlayer)) return

    var effectInstance = event.getEffectInstance()
    if (effectInstance == null) return

    var effectKey = _CatHookForgeRegistries.MOB_EFFECTS.getKey(effectInstance.getEffect())
    if (effectKey == null) return

    var effectId = effectKey.toString()
    if (effectId === 'cataclysm:stun' || effectId === 'cataclysm:curse_of_desert') {
      event.setResult(_CatHookEventResult.DENY)
    }
  } catch (err) {
    console.error('[cataclysm_combat_hooks] MobEffectEvent$Applicable error: ' + err)
  }
})

ForgeEvents.onEvent('net.minecraftforge.event.entity.ProjectileImpactEvent', event => {
  try {
    var projectile = event.getProjectile()
    if (projectile == null || projectile.level() == null || projectile.level().isClientSide()) return
    if (!(projectile instanceof _CatHookAbstractArrow)) return

    var hitResult = event.getRayTraceResult()
    if (!(hitResult instanceof _CatHookEntityHitResult)) return

    var target = hitResult.getEntity()
    if (target == null) return

    var entityKey = _CatHookForgeRegistries.ENTITY_TYPES.getKey(target.getType())
    if (entityKey == null) return
    var entityType = entityKey.toString()
    if (
      entityType !== 'cataclysm:ancient_remnant' &&
      entityType !== 'cataclysm:kobolediator' &&
      entityType !== 'cataclysm:wadjet'
    ) {
      return
    }

    // Respect dormant / invulnerable boss states (NOTE: Wadjet.isAwaken() is true when dormant/invulnerable)
    if (entityType === 'cataclysm:ancient_remnant') {
      if (target.isSleep() || target.getAttackState() === 7) return
    } else if (entityType === 'cataclysm:kobolediator') {
      if (target.isSleep()) return
    } else if (entityType === 'cataclysm:wadjet') {
      if (target.isAwaken()) return
    }

    var speed = projectile.getDeltaMovement().length()
    var dmg = Math.ceil(Math.max(0.0, speed * projectile.getBaseDamage()))
    if (projectile.isCritArrow()) {
      dmg += Math.floor(Math.random() * (dmg / 2 + 2))
    }

    var level = target.level()
    var owner = projectile.getOwner()
    var source = null
    if (owner instanceof _CatHookPlayer) {
      source = level.damageSources().playerAttack(owner)
    } else if (owner instanceof _CatHookLivingEntity) {
      source = level.damageSources().mobAttack(owner)
    } else {
      source = level.damageSources().generic()
    }

    if (dmg > 0) {
      target.hurt(source, dmg)
    }
    projectile.discard()
    event.setImpactResult(_CatHookImpactResult.STOP_AT_CURRENT_NO_DAMAGE)
  } catch (err) {
    console.error('[cataclysm_combat_hooks] ProjectileImpactEvent error: ' + err)
  }
})
