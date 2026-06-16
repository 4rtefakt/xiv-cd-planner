import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Ability, Job } from '../../types';
import { AbilityIcon, JobIcon } from '../Icon';
import { usePlanStore } from '../../state/planStore';
import { abilityName, jobName, useT } from '../../i18n';
import { resolveAbilityAtLevel } from '../../lib/abilityResolve';
import { AbilityRow } from './AbilityRow';
import { AbilityTooltipHost } from '../AbilityTooltip';

/**
 * Filter + sort an ability list for display :
 *   - drop abilities not unlocked at the encounter's level
 *   - drop abilities the user has manually hidden for this room
 *   - resolve level_variants → returned objects already carry the
 *     scaled potency/recast/effect for `level`
 *   - sort by recast desc (long CDs at the top, instants at the bottom)
 *
 * Hidden abilities stay in the seed (their uses can be restored if the
 * user un-hides them later in the same plan), but disappear from the UI.
 */
function filterAndSortAbilities(
  job: Job | undefined,
  level: number,
  hiddenIds: string[],
): Ability[] {
  if (!job) return [];
  const hiddenSet = new Set(hiddenIds);
  return job.abilities
    .filter((ab) => ab.level_unlocked <= level && !hiddenSet.has(ab.id))
    .map((ab) => resolveAbilityAtLevel(ab, level))
    .sort((a, b) => b.recast - a.recast);
}

/**
 * Vertical-mode restore-hidden control : a small "+N" pill in the player
 * band that pops a list of this job's hidden cooldowns ; clicking one
 * un-hides it. Mirrors the horizontal footer chips in a column-friendly
 * shape.
 */
function RestoreHiddenControl({
  hidden,
  lang,
  onRestore,
}: {
  hidden: Ability[];
  lang: ReturnType<typeof usePlanStore.getState>['lang'];
  onRestore: (abilityId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const t = useT();

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      const tgt = e.target as Node;
      if (btnRef.current?.contains(tgt)) return;
      if ((tgt as HTMLElement).closest?.('.ph-restore-pop')) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    const tm = setTimeout(() => document.addEventListener('click', onDoc), 0);
    document.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(tm);
      document.removeEventListener('click', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="ph-restore-hidden">
      <button
        ref={btnRef}
        type="button"
        className="ph-restore-btn"
        title={t('ability.unhide')}
        onClick={(e) => {
          e.stopPropagation();
          if (btnRef.current) setAnchor(btnRef.current.getBoundingClientRect());
          setOpen((v) => !v);
        }}
      >
        +{hidden.length}
      </button>
      {open && anchor && createPortal(
        <div
          className="ph-restore-pop"
          style={{
            position: 'fixed',
            top: anchor.bottom + 4,
            left: Math.max(8, Math.min(window.innerWidth - 200, anchor.left)),
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="ph-restore-pop-label">{t('ability.restoreHidden')}</div>
          {hidden.map((ab) => (
            <button
              key={ab.id}
              type="button"
              className="ph-restore-pop-opt"
              onClick={() => { onRestore(ab.id); setOpen(false); }}
              title={abilityName(ab, lang)}
            >
              <span className="ph-restore-pop-icon">
                <AbilityIcon src={ab.icon} fallbackGlyph={ab.icon_glyph} alt={abilityName(ab, lang)} />
              </span>
              <span className="ph-restore-pop-name">{abilityName(ab, lang)}</span>
            </button>
          ))}
        </div>,
        document.body,
      )}
    </div>
  );
}

/**
 * Left labels column for the player groups. Each player has:
 *   - a header row (job icon + name + badge + collapse caret)
 *   - one ability row per ability of the player's job (when expanded)
 *
 * Click on header → toggle collapse.
 */
export function PlayerGroupsLeft() {
  const party = usePlanStore((s) => s.party);
  const jobs = usePlanStore((s) => s.jobs);
  const collapsed = usePlanStore((s) => s.collapsed);
  const toggleCollapsed = usePlanStore((s) => s.toggleCollapsed);
  const lang = usePlanStore((s) => s.lang);
  const level = usePlanStore((s) => s.encounter.level);
  const hiddenAbilityIds = usePlanStore((s) => s.hiddenAbilityIds);
  const toggleAbilityHidden = usePlanStore((s) => s.toggleAbilityHidden);
  const readOnly = usePlanStore((s) => s.readOnly);
  const orientation = usePlanStore((s) => s.orientation);
  const t = useT();

  const jobByCode = useMemo(() => {
    const m = new Map<string, Job>();
    for (const j of jobs) m.set(j.code, j);
    return m;
  }, [jobs]);

  let alt = 0;

  return (
    <div className="left-player-groups">
      {party.map((p) => {
        const job = jobByCode.get(p.job);
        const sortedAbilities = filterAndSortAbilities(job, level, hiddenAbilityIds);
        const hiddenForThisJob = job
          ? job.abilities
              .filter((ab) => hiddenAbilityIds.includes(ab.id) && ab.level_unlocked <= level)
              .map((ab) => resolveAbilityAtLevel(ab, level))
          : [];
        const isVertical = orientation === 'vertical';
        const isCollapsed = !!collapsed[p.id];
        const role = job?.role ?? 'dps';
        return (
          <div key={p.id} className={`player-group${isCollapsed ? ' collapsed' : ''}`}>
            <div
              className={`player-header-left player-header-row-height role-${role}${role === 'dps' && job?.sub_role ? ` sub-${job.sub_role}` : ''}`}
              onClick={(e) => {
                if ((e.target as HTMLElement).closest('.ph-restore-hidden')) return;
                toggleCollapsed(p.id);
              }}
              title={isCollapsed ? t('player.expand') : t('player.collapse')}
            >
              <div className="ph-job-icon">
                {job ? <JobIcon src={job.icon} fallbackCode={job.code} alt={jobName(job, lang)} /> : null}
              </div>
              <div className="ph-name-block">
                <span className="ph-name">{p.name}</span>
                <span className="ph-badge">{p.badge}</span>
              </div>
              {isVertical && !readOnly && hiddenForThisJob.length > 0 && (
                <RestoreHiddenControl
                  hidden={hiddenForThisJob}
                  lang={lang}
                  onRestore={(id) => toggleAbilityHidden(id)}
                />
              )}
              <span className="ph-collapse">{isCollapsed ? '▶' : '▼'}</span>
            </div>
            {!isCollapsed &&
              sortedAbilities.map((ab) => {
                const altClass = alt++ % 2 === 1 ? 'alt' : '';
                return (
                  <AbilityTooltipHost key={ab.id} ability={ab}>
                    <div
                      className={`cd-row-left type-${ab.mit_type} cd-row-height ${altClass}`}
                      onContextMenu={(e) => {
                        if (readOnly) return;
                        e.preventDefault();
                        toggleAbilityHidden(ab.id);
                      }}
                    >
                      <span className="cd-indent" />
                      <span className="cd-ability-icon" style={{ color: 'var(--ability-color)' }}>
                        <AbilityIcon src={ab.icon} fallbackGlyph={ab.icon_glyph} alt={abilityName(ab, lang)} />
                      </span>
                      <span className="cd-row-name">{abilityName(ab, lang)}</span>
                      <span className="cd-row-cd">{ab.recast}s</span>
                    </div>
                  </AbilityTooltipHost>
                );
              })}
            {!isVertical && !isCollapsed && hiddenForThisJob.length > 0 && (
              <div className="cd-row-hidden-footer">
                <span className="cd-indent" />
                {hiddenForThisJob.map((ab) => (
                  <button
                    key={ab.id}
                    type="button"
                    className="cd-hidden-chip"
                    onClick={() => toggleAbilityHidden(ab.id)}
                    title={abilityName(ab, lang)}
                  >
                    <span className="cd-hidden-chip-icon">
                      <AbilityIcon src={ab.icon} fallbackGlyph={ab.icon_glyph} alt={abilityName(ab, lang)} />
                    </span>
                    <span className="cd-hidden-chip-name">{abilityName(ab, lang)}</span>
                    <span className="cd-hidden-chip-x">+</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/**
 * Right canvas column — header strip per player (role-tinted) + drop-
 * target ability rows. Counts alternating-row stripes from the same
 * counter as the left side so the visual zebra stays aligned.
 */
export function PlayerGroupsRight() {
  const party = usePlanStore((s) => s.party);
  const jobs = usePlanStore((s) => s.jobs);
  const collapsed = usePlanStore((s) => s.collapsed);
  const uses = usePlanStore((s) => s.uses);
  const fightDuration = usePlanStore((s) => s.encounter.fight_duration);
  const level = usePlanStore((s) => s.encounter.level);
  const hiddenAbilityIds = usePlanStore((s) => s.hiddenAbilityIds);
  const orientation = usePlanStore((s) => s.orientation);

  const jobByCode = useMemo(() => {
    const m = new Map<string, Job>();
    for (const j of jobs) m.set(j.code, j);
    return m;
  }, [jobs]);

  let alt = 0;

  return (
    <div className="right-player-groups">
      {party.map((p) => {
        const job = jobByCode.get(p.job);
        const sortedAbilities = filterAndSortAbilities(job, level, hiddenAbilityIds);
        const hiddenForThisJob = job
          ? job.abilities.filter(
              (ab) => hiddenAbilityIds.includes(ab.id) && ab.level_unlocked <= level,
            )
          : [];
        const isVertical = orientation === 'vertical';
        const isCollapsed = !!collapsed[p.id];
        const role = job?.role ?? 'dps';
        return (
          <div key={p.id} className={`player-group${isCollapsed ? ' collapsed' : ''}`}>
            <div className={`player-header-right player-header-row-height role-${role}${role === 'dps' && job?.sub_role ? ` sub-${job.sub_role}` : ''}`} />
            {!isCollapsed &&
              sortedAbilities.map((ab) => {
                const isAlt = alt++ % 2 === 1;
                return (
                  <AbilityRow
                    key={ab.id}
                    playerId={p.id}
                    ability={ab}
                    uses={uses}
                    alt={isAlt}
                    fightDuration={fightDuration}
                  />
                );
              })}
            {/* Empty spacer matching the .cd-row-hidden-footer on the left
                column so the two scroll regions stay vertically aligned. */}
            {!isVertical && !isCollapsed && hiddenForThisJob.length > 0 && (
              <div className="cd-row-hidden-footer-spacer" aria-hidden />
            )}
          </div>
        );
      })}
    </div>
  );
}
