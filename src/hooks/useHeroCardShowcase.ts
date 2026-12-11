import { useCallback, useEffect, useRef, useState } from 'react';
import type { HeroCardVfxEvent } from '../components/HeroCardVfxOverlay';
import { soundEngine } from '../engines/soundEngine';
import type { PetDef, WeaponDef } from '../types/game';
import {
  isBackdropActive,
  prefersReducedMotion,
  subscribeBackdropActivity,
} from '../utils/renderActivity';

interface UseHeroCardShowcaseOptions {
  weapon?: WeaponDef | null;
  artifact?: WeaponDef | null;
  pet?: PetDef | null;
  /** Enable staggered periodic idle showcases (default true on HomeLobby hero card) */
  autoSchedule?: boolean;
  /** Automatically fire showcase effect when weapon/artifact/pet changes (default true) */
  triggerOnChange?: boolean;
}

export function useHeroCardShowcase({
  weapon = null,
  artifact = null,
  pet = null,
  autoSchedule = true,
  triggerOnChange = true,
}: UseHeroCardShowcaseOptions) {
  const seqRef = useRef(0);
  const busyUntilRef = useRef(0);
  const cycleIdxRef = useRef(0);

  const [vfxEvent, setVfxEvent] = useState<HeroCardVfxEvent | null>(null);
  const [artifactPulseKey, setArtifactPulseKey] = useState(0);
  const [petOrbitKey, setPetOrbitKey] = useState(0);
  const [mountFlyInKey, setMountFlyInKey] = useState(0);

  const triggerArtifact = useCallback(
    (playSfx = false) => {
      if (!artifact || prefersReducedMotion()) return;
      const id = ++seqRef.current;
      const durationMs = 2650;
      busyUntilRef.current = Date.now() + durationMs + 400;
      setArtifactPulseKey(id);
      setVfxEvent({
        id,
        type: 'artifact_pulse',
        color: artifact.glowColor || '#fbbf24',
        secondaryColor: '#fde68a',
        textureUrl: artifact.imageUrl,
        durationMs,
      });
      if (playSfx) soundEngine.playCorrect(true);
    },
    [artifact]
  );

  const triggerPet = useCallback(
    (playSfx = false) => {
      if (!pet || prefersReducedMotion()) return;
      const id = ++seqRef.current;
      const durationMs = 3100;
      busyUntilRef.current = Date.now() + durationMs + 400;
      setPetOrbitKey(id);
      setVfxEvent({
        id,
        type: 'pet_orbit',
        color: pet.vfxColor || '#38bdf8',
        secondaryColor: '#fde68a',
        durationMs,
      });
      if (playSfx) soundEngine.playClick();
    },
    [pet]
  );

  const triggerMount = useCallback(
    (playSfx = false) => {
      if (!weapon || prefersReducedMotion()) return;
      const id = ++seqRef.current;
      const durationMs = 2250;
      busyUntilRef.current = Date.now() + durationMs + 400;
      setMountFlyInKey(id);
      setVfxEvent({
        id,
        type: 'mount_flyin',
        color: weapon.glowColor || '#38bdf8',
        secondaryColor: '#fef08a',
        durationMs,
      });
      if (playSfx) soundEngine.playSlash(weapon.tier >= 4);
    },
    [weapon]
  );

  // Fire immediately whenever the user switches/equips a new artifact, pet, or flying mount
  const prevArtifactIdRef = useRef<string | null>(artifact?.id ?? null);
  const prevPetIdRef = useRef<string | null>(pet?.id ?? null);
  const prevWeaponIdRef = useRef<string | null>(weapon?.id ?? null);

  useEffect(() => {
    const nextId = artifact?.id ?? null;
    if (triggerOnChange && nextId && nextId !== prevArtifactIdRef.current) {
      triggerArtifact(false);
    }
    prevArtifactIdRef.current = nextId;
  }, [artifact?.id, triggerArtifact, triggerOnChange]);

  useEffect(() => {
    const nextId = pet?.id ?? null;
    if (triggerOnChange && nextId && nextId !== prevPetIdRef.current) {
      triggerPet(false);
    }
    prevPetIdRef.current = nextId;
  }, [pet?.id, triggerOnChange, triggerPet]);

  useEffect(() => {
    const nextId = weapon?.id ?? null;
    if (triggerOnChange && nextId && nextId !== prevWeaponIdRef.current) {
      triggerMount(false);
    }
    prevWeaponIdRef.current = nextId;
  }, [triggerMount, triggerOnChange, weapon?.id]);

  // Periodic staggered idle scheduler (completely clears timers when idle / unfocused / occluded!)
  useEffect(() => {
    if (!autoSchedule || prefersReducedMotion()) return;

    const available: Array<'artifact' | 'pet' | 'mount'> = [];
    if (artifact) available.push('artifact');
    if (pet) available.push('pet');
    if (weapon) available.push('mount');
    if (available.length === 0) return;

    const runNext = () => {
      if (!isBackdropActive()) return;
      if (Date.now() < busyUntilRef.current) return;
      const kind = available[cycleIdxRef.current % available.length];
      cycleIdxRef.current += 1;
      if (kind === 'artifact') triggerArtifact(false);
      else if (kind === 'pet') triggerPet(false);
      else if (kind === 'mount') triggerMount(false);
    };

    let initialTimer: number | null = null;
    let intervalId: number | null = null;

    const stopTimers = () => {
      if (initialTimer !== null) {
        window.clearTimeout(initialTimer);
        initialTimer = null;
      }
      if (intervalId !== null) {
        window.clearInterval(intervalId);
        intervalId = null;
      }
    };

    const syncTimers = () => {
      if (!isBackdropActive()) {
        stopTimers();
        return;
      }
      if (intervalId === null) {
        initialTimer = window.setTimeout(runNext, 3200);
        intervalId = window.setInterval(runNext, 7200);
      }
    };

    const unsub = subscribeBackdropActivity(syncTimers);
    syncTimers();

    return () => {
      unsub();
      stopTimers();
    };
  }, [artifact, autoSchedule, pet, triggerArtifact, triggerMount, triggerPet, weapon]);

  return {
    vfxEvent,
    artifactPulseKey,
    petOrbitKey,
    mountFlyInKey,
    triggerArtifact,
    triggerPet,
    triggerMount,
  };
}
