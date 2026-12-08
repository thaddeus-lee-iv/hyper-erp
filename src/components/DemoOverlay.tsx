import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Play,
  Pause,
  SkipForward,
  SkipBack,
  X,
  Mic,
  Info,
  RotateCcw,
  Volume2,
  VolumeX,
  ListOrdered,
  Hand,
  ChevronUp,
  Minimize2,
  Maximize2
} from 'lucide-react';
import { DemoStep } from '../data/demoScript';
import {
  narrateStep,
  stopNarration,
  startLiveChat,
  stopLiveChat,
  playStreamingAudio,
  NarrationEngine,
  prefetchNarration
} from '../services/geminiAudio';
import './DemoOverlay.css';

const ARCHITECTURE_GROUNDING =
  "You are an AI Co-Presenter explaining HyperERP: a full-stack workforce readiness, custom fields (EAV), and dispatch platform powered by SQL Server 2025, a Node.js API gateway, and a .NET 8 Hyperdimensional Computing (HDC) engine using 8,192-bit binary vectors, 4-slot weighted row encoding (Department: 3, CallType: 2, Location: 2, Priority: 2), context-packet Suggested Collections, and automated PII redaction in career dossiers.";

interface DemoOverlayProps {
  isOpen: boolean;
  script: DemoStep[];
  onClose: () => void;
  onTabChange: (tab: any) => void;
  onSubTabChange: (subtab: any) => void;
}

interface SpotlightBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

function findScrollableElement(el: HTMLElement): HTMLElement {
  let curr: HTMLElement | null = el;
  while (curr && curr !== document.body && curr !== document.documentElement) {
    if (curr.scrollHeight > curr.clientHeight + 4) {
      const style = window.getComputedStyle(curr);
      if (style.overflowY === 'auto' || style.overflowY === 'scroll') {
        return curr;
      }
    }
    curr = curr.parentElement;
  }
  const mainEl = document.querySelector('main') as HTMLElement | null;
  if (mainEl && mainEl.scrollHeight > mainEl.clientHeight + 4) {
    return mainEl;
  }
  return (document.scrollingElement as HTMLElement) || el;
}

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5, 2];

const DemoOverlay: React.FC<DemoOverlayProps> = ({
  isOpen,
  script,
  onClose,
  onTabChange,
  onSubTabChange
}) => {
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isAutoPlay, setIsAutoPlay] = useState(true);
  const [isNarrationEnabled, setIsNarrationEnabled] = useState(true);
  const [narrationEngine, setNarrationEngine] = useState<'gemini' | 'piper'>('gemini');
  const [spotlightBox, setSpotlightBox] = useState<SpotlightBox | null>(null);
  const [activeSelector, setActiveSelector] = useState<string>('body');
  const [clickPulse, setClickPulse] = useState<{ x: number; y: number; key: number } | null>(null);
  const [isLiveChatOpen, setIsLiveChatOpen] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [engineStatus, setEngineStatus] = useState<NarrationEngine>('idle');
  const [speed, setSpeed] = useState<number>(1);
  const [showChapters, setShowChapters] = useState<boolean>(false);
  const [isExploreMode, setIsExploreMode] = useState<boolean>(false);
  const [isTooltipMinimized, setIsTooltipMinimized] = useState<boolean>(false);
  const [replayTick, setReplayTick] = useState(0);
  const [tooltipSize, setTooltipSize] = useState<{ width: number; height: number }>({ width: 360, height: 240 });
  const [viewport, setViewport] = useState<{ vw: number; vh: number }>({
    vw: typeof window !== 'undefined' ? window.innerWidth : 1280,
    vh: typeof window !== 'undefined' ? window.innerHeight : 800
  });

  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const chaptersMenuRef = useRef<HTMLDivElement | null>(null);

  // Refs for cancellation & fresh state inside async callbacks
  const stepRunIdRef = useRef<number>(0);
  const advanceTimerRef = useRef<number | null>(null);
  const clickTimerRef = useRef<number | null>(null);
  const postClickTimerRef = useRef<number | null>(null);
  const waitPollTimerRef = useRef<number | null>(null);
  const spotlightPollRef = useRef<number | null>(null);
  const scrollAnimRef = useRef<number | null>(null);
  const actionCompletedStepRef = useRef<string | null>(null);

  const isPausedRef = useRef(isPaused);
  isPausedRef.current = isPaused;
  const isExploreModeRef = useRef(isExploreMode);
  isExploreModeRef.current = isExploreMode;
  const isAutoPlayRef = useRef(isAutoPlay);
  isAutoPlayRef.current = isAutoPlay;
  const speedRef = useRef(speed);
  speedRef.current = speed;

  const currentStep = script[currentStepIndex];

  const chapters = useMemo(() => {
    const out: { phase: string; shortPhase: string; firstIndex: number; count: number }[] = [];
    script.forEach((s, i) => {
      if (!out.length || out[out.length - 1].phase !== s.phase) {
        const shortPhase = s.phase.replace(/^Part\s+\d+:\s*/i, '');
        out.push({ phase: s.phase, shortPhase, firstIndex: i, count: 1 });
      } else {
        out[out.length - 1].count++;
      }
    });
    return out;
  }, [script]);

  const currentChapterIndex = useMemo(() => {
    for (let i = chapters.length - 1; i >= 0; i--) {
      if (currentStepIndex >= chapters[i].firstIndex) return i;
    }
    return 0;
  }, [chapters, currentStepIndex]);

  const clearAllStepTimers = useCallback(() => {
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
    if (clickTimerRef.current !== null) {
      window.clearTimeout(clickTimerRef.current);
      clickTimerRef.current = null;
    }
    if (postClickTimerRef.current !== null) {
      window.clearTimeout(postClickTimerRef.current);
      postClickTimerRef.current = null;
    }
    if (waitPollTimerRef.current !== null) {
      window.clearTimeout(waitPollTimerRef.current);
      waitPollTimerRef.current = null;
    }
  }, []);

  const clearSpotlightPoll = useCallback(() => {
    if (spotlightPollRef.current !== null) {
      window.clearInterval(spotlightPollRef.current);
      spotlightPollRef.current = null;
    }
  }, []);

  const cancelScrollAnimation = useCallback(() => {
    if (scrollAnimRef.current !== null) {
      window.cancelAnimationFrame(scrollAnimRef.current);
      scrollAnimRef.current = null;
    }
  }, []);

  const resolveTarget = useCallback((selector: string): HTMLElement | null => {
    if (!selector || selector === 'body') return null;
    const el = document.querySelector(selector) as HTMLElement | null;
    if (!el) return null;

    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return null;

    const rect = el.getBoundingClientRect();
    if (!Number.isFinite(rect.width) || !Number.isFinite(rect.height)) return null;
    if (rect.width < 8 || rect.height < 8) return null;

    return el;
  }, []);

  const scrollElementIntoComfortZone = useCallback((el: HTMLElement) => {
    const rect = el.getBoundingClientRect();
    const vh = window.innerHeight;
    const topMargin = 72;
    const bottomMargin = vh - 110;
    if (rect.height < vh * 0.72 && (rect.top < topMargin || rect.bottom > bottomMargin)) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
    }
  }, []);

  const animateElementScroll = useCallback((targetEl: HTMLElement, rawDeltaOrTop: string, durationMs: number) => {
    cancelScrollAnimation();

    const scrollContainer = findScrollableElement(targetEl);
    const parsed = parseInt(rawDeltaOrTop.trim(), 10);
    if (!Number.isFinite(parsed)) return;

    const isRelative = rawDeltaOrTop.trim().startsWith('+') || rawDeltaOrTop.trim().startsWith('-');
    const desiredTop = isRelative ? scrollContainer.scrollTop + parsed : parsed;

    const maxTop = Math.max(0, scrollContainer.scrollHeight - scrollContainer.clientHeight);
    const clampedTarget = Math.max(0, Math.min(desiredTop, maxTop));
    const startTop = scrollContainer.scrollTop;
    const delta = clampedTarget - startTop;
    if (Math.abs(delta) < 1) return;

    const startAt = performance.now();
    const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

    const tick = (now: number) => {
      const progress = Math.min(1, (now - startAt) / durationMs);
      scrollContainer.scrollTop = startTop + delta * easeInOut(progress);
      if (progress < 1) {
        scrollAnimRef.current = window.requestAnimationFrame(tick);
      } else {
        scrollAnimRef.current = null;
      }
    };

    scrollAnimRef.current = window.requestAnimationFrame(tick);
  }, [cancelScrollAnimation]);

  // Measure tooltip size so placement never clips or overlaps controls
  useEffect(() => {
    if (!isOpen || !tooltipRef.current) return;
    const el = tooltipRef.current;
    const updateSize = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 40 && r.height > 40) {
        setTooltipSize(prev =>
          Math.abs(prev.width - r.width) < 2 && Math.abs(prev.height - r.height) < 2
            ? prev
            : { width: Math.round(r.width), height: Math.round(r.height) }
        );
      }
    };
    updateSize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateSize) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, [isOpen, currentStepIndex, isTooltipMinimized]);

  // Track viewport size for responsive placement
  useEffect(() => {
    if (!isOpen) return;
    const onResize = () => setViewport({ vw: window.innerWidth, vh: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [isOpen]);

  // Close chapter menu on outside click
  useEffect(() => {
    if (!showChapters) return;
    const onPointerDown = (e: MouseEvent) => {
      if (chaptersMenuRef.current && !chaptersMenuRef.current.contains(e.target as Node)) {
        setShowChapters(false);
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    return () => window.removeEventListener('mousedown', onPointerDown);
  }, [showChapters]);

  // Initialization and global cleanup when opening/closing overlay
  useEffect(() => {
    stepRunIdRef.current++;
    clearAllStepTimers();
    clearSpotlightPoll();
    cancelScrollAnimation();

    if (!isOpen) {
      stopNarration();
      stopLiveChat();
      setSpotlightBox(null);
      setClickPulse(null);
      actionCompletedStepRef.current = null;
    } else {
      setCurrentStepIndex(0);
      setIsPaused(false);
      setIsExploreMode(false);
      setIsLiveChatOpen(false);
      setShowChapters(false);
      actionCompletedStepRef.current = null;
      onTabChange('dashboard');
      onSubTabChange('fields');
      if (script[0]) {
        setActiveSelector(script[0].targetSelector);
      }
    }
    return () => {
      stepRunIdRef.current++;
      stopNarration();
      stopLiveChat();
      clearAllStepTimers();
      clearSpotlightPoll();
      cancelScrollAnimation();
    };
  }, [isOpen, clearAllStepTimers, clearSpotlightPoll, cancelScrollAnimation]);

  // Update spotlight rectangle without triggering recursive scrollIntoView loops
  const updateSpotlight = useCallback((selectorOverride?: string, shouldScrollIntoView = false) => {
    if (!isOpen || !currentStep) return;
    const targetSel = selectorOverride ?? activeSelector;

    if (!targetSel || targetSel === 'body') {
      clearSpotlightPoll();
      setSpotlightBox(null);
      return;
    }

    const applyElementRect = (el: HTMLElement, scrollIfNeeded: boolean) => {
      if (scrollIfNeeded) {
        scrollElementIntoComfortZone(el);
      }
      const r = el.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const pad = 8;
      const left = Math.max(4, Math.round(r.left - pad));
      const top = Math.max(4, Math.round(r.top - pad));
      const right = Math.min(vw - 4, Math.round(r.right + pad));
      const bottom = Math.min(vh - 4, Math.round(r.bottom + pad));
      const nextBox: SpotlightBox = {
        top,
        left,
        width: Math.max(24, right - left),
        height: Math.max(24, bottom - top)
      };

      setSpotlightBox(prev => {
        if (!prev) return nextBox;
        const unchanged =
          Math.abs(prev.left - nextBox.left) < 1.5 &&
          Math.abs(prev.top - nextBox.top) < 1.5 &&
          Math.abs(prev.width - nextBox.width) < 1.5 &&
          Math.abs(prev.height - nextBox.height) < 1.5;
        return unchanged ? prev : nextBox;
      });
    };

    const element = resolveTarget(targetSel);
    if (element) {
      clearSpotlightPoll();
      applyElementRect(element, shouldScrollIntoView);
      return;
    }

    clearSpotlightPoll();
    let tries = 0;
    spotlightPollRef.current = window.setInterval(() => {
      tries++;
      const polled = resolveTarget(targetSel);
      if (polled) {
        clearSpotlightPoll();
        applyElementRect(polled, true);
      } else if (tries > 40) {
        clearSpotlightPoll();
      }
    }, 100);
  }, [isOpen, currentStep, activeSelector, resolveTarget, clearSpotlightPoll, scrollElementIntoComfortZone]);

  // Keep spotlight synced with scroll, resize, and layout shifts
  useEffect(() => {
    if (!isOpen) return;
    updateSpotlight(activeSelector, false);
    const onScrollOrResize = () => updateSpotlight(activeSelector, false);
    window.addEventListener('resize', onScrollOrResize);
    window.addEventListener('scroll', onScrollOrResize, true);
    const intervalId = window.setInterval(() => updateSpotlight(activeSelector, false), 220);
    return () => {
      window.removeEventListener('resize', onScrollOrResize);
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.clearInterval(intervalId);
      clearSpotlightPoll();
    };
  }, [isOpen, activeSelector, updateSpotlight, clearSpotlightPoll]);

  // Core step execution & choreographed timing
  useEffect(() => {
    if (!isOpen || !currentStep) return;

    // If paused or in interactive explore mode, hold steady
    if (isPaused || isExploreMode) {
      clearAllStepTimers();
      cancelScrollAnimation();
      stopNarration();
      return;
    }

    const myRunId = ++stepRunIdRef.current;
    clearAllStepTimers();
    cancelScrollAnimation();

    // Prefetch the NEXT step's narration in the background (one step lookahead)
    const nextStep = script[currentStepIndex + 1];
    if (nextStep?.narration) {
      prefetchNarration(nextStep.narration, nextStep.id);
    }

    const actionAlreadyDone = actionCompletedStepRef.current === currentStep.id;
    const isNavButtonStep =
      currentStep.action === 'click' &&
      (currentStep.targetSelector.startsWith('[data-demo="nav-') ||
        currentStep.targetSelector.startsWith('[data-demo="subtab-'));

    // Close any leftover modal if the current step isn't interacting with it
    if (!actionAlreadyDone) {
      const modalMap: Array<{ modalSel: string; closeSel: string; openSel: string }> = [
        {
          modalSel: '[data-demo="career-report-modal"]',
          closeSel: '[data-demo="career-report-close"]',
          openSel: '[data-demo="generate-career-report-btn"]'
        },
        {
          modalSel: '[data-demo="employee-compare-modal"]',
          closeSel: '[data-demo="employee-compare-close"]',
          openSel: '[data-demo="employee-compare-open"]'
        },
        {
          modalSel: '[data-demo="event-employee-compare-modal"]',
          closeSel: '[data-demo="event-employee-compare-close"]',
          openSel: '[data-demo="event-employee-compare-open"]'
        }
      ];
      for (const m of modalMap) {
        if (
          currentStep.targetSelector !== m.modalSel &&
          currentStep.targetSelector !== m.closeSel &&
          currentStep.targetSelector !== m.openSel
        ) {
          const closeBtn = document.querySelector(m.closeSel) as HTMLElement | null;
          if (closeBtn) closeBtn.click();
        }
      }

      // Sync tab/subtab immediately ONLY if this step isn't about to click that nav/subtab button itself
      if (currentStep.tab && !currentStep.targetSelector.startsWith('[data-demo="nav-')) {
        onTabChange(currentStep.tab);
      }
      if (currentStep.subtab && !isNavButtonStep) {
        onSubTabChange(currentStep.subtab);
      }
    }

    // Set initial spotlight target for this step
    const initialTarget =
      actionAlreadyDone && currentStep.focusAfterClick
        ? currentStep.focusAfterClick
        : currentStep.targetSelector;
    setActiveSelector(initialTarget);
    updateSpotlight(initialTarget, currentStep.action !== 'scroll');

    // Helper: poll for element with self-healing parent expansion when jumping chapters
    const waitForElement = (selector: string, cb: (el: HTMLElement | null) => void, maxMs = 7000) => {
      const start = Date.now();
      let attemptedParentExpand = false;

      const tick = () => {
        if (stepRunIdRef.current !== myRunId) return;
        const el = resolveTarget(selector);
        if (el) {
          cb(el);
          return;
        }

        if (!attemptedParentExpand && Date.now() - start > 300) {
          if (currentStep.tab === 'events' && selector !== '[data-demo="event-card-0"]') {
            const recBtn = resolveTarget('[data-demo="event-recommendations-btn"]');
            if (!recBtn) {
              const evtCard = resolveTarget('[data-demo="event-card-0"]');
              if (evtCard) evtCard.click();
            } else if (selector !== '[data-demo="event-recommendations-btn"]') {
              recBtn.click();
            }
            attemptedParentExpand = true;
          } else if (selector === '[data-demo="career-report-modal"]' || selector === '[data-demo="career-report-close"]') {
            const genBtn = resolveTarget('[data-demo="generate-career-report-btn"]');
            if (genBtn) genBtn.click();
            attemptedParentExpand = true;
          }
        }

        if (Date.now() - start > maxMs) {
          cb(null);
          return;
        }
        waitPollTimerRef.current = window.setTimeout(tick, 100);
      };
      tick();
    };

    // Track when UI action + post-action focus has settled
    let resolveActionSettled!: () => void;
    const actionSettledPromise = new Promise<void>(resolve => {
      resolveActionSettled = resolve;
    });

    const currentSpeed = Math.max(0.5, speedRef.current);

    if (!actionAlreadyDone) {
      if (currentStep.action === 'click') {
        waitForElement(currentStep.targetSelector, (el) => {
          if (stepRunIdRef.current !== myRunId) return;
          if (!el) {
            actionCompletedStepRef.current = currentStep.id;
            resolveActionSettled();
            return;
          }

          // Phase 1: Highlight the button before clicking
          scrollElementIntoComfortZone(el);
          updateSpotlight(currentStep.targetSelector, false);

          const delayMs = Math.max(
            350,
            Math.round((currentStep.clickDelayMs ?? 950) / currentSpeed)
          );

          clickTimerRef.current = window.setTimeout(() => {
            if (stepRunIdRef.current !== myRunId) return;
            const liveEl = resolveTarget(currentStep.targetSelector) || el;
            const rect = liveEl.getBoundingClientRect();
            setClickPulse({
              x: Math.round(rect.left + rect.width / 2),
              y: Math.round(rect.top + rect.height / 2),
              key: Date.now()
            });

            liveEl.dispatchEvent(new MouseEvent('mousedown', { view: window, bubbles: true, cancelable: true }));
            liveEl.dispatchEvent(new MouseEvent('mouseup', { view: window, bubbles: true, cancelable: true }));
            liveEl.click();

            if (currentStep.tab) onTabChange(currentStep.tab);
            if (currentStep.subtab) onSubTabChange(currentStep.subtab);
            actionCompletedStepRef.current = currentStep.id;

            // Phase 2: Shift spotlight to focusAfterClick (if specified) so user sees the result
            const nextFocus = currentStep.focusAfterClick || currentStep.targetSelector;
            postClickTimerRef.current = window.setTimeout(() => {
              if (stepRunIdRef.current !== myRunId) return;
              setActiveSelector(nextFocus);
              waitForElement(nextFocus, (afterEl) => {
                if (stepRunIdRef.current !== myRunId) return;
                if (afterEl) {
                  scrollElementIntoComfortZone(afterEl);
                  updateSpotlight(nextFocus, false);
                }
                // Give viewer at least 1.4s after the click result appears before step can advance
                window.setTimeout(() => {
                  if (stepRunIdRef.current === myRunId) resolveActionSettled();
                }, Math.round(1400 / currentSpeed));
              }, 4000);
            }, 260);
          }, delayMs);
        });
      } else if (currentStep.action === 'scroll') {
        waitForElement(currentStep.targetSelector, (el) => {
          if (stepRunIdRef.current !== myRunId) return;
          if (el) {
            updateSpotlight(currentStep.targetSelector, false);
            const rawTop = (currentStep.actionValue || '+220').trim();
            const scrollDuration = Math.max(
              1600,
              Math.min(7000, Math.round((currentStep.duration * 0.75) / currentSpeed))
            );
            animateElementScroll(el, rawTop, scrollDuration);
          }
          actionCompletedStepRef.current = currentStep.id;
          window.setTimeout(() => {
            if (stepRunIdRef.current === myRunId) resolveActionSettled();
          }, Math.round(1800 / currentSpeed));
        });
      } else if (currentStep.action === 'openLiveChat') {
        if (!isLiveChatOpen) {
          startLiveChat((audio) => {
            playStreamingAudio(audio);
          }, ARCHITECTURE_GROUNDING);
          setIsListening(true);
          setIsLiveChatOpen(true);
        }
        actionCompletedStepRef.current = currentStep.id;
        resolveActionSettled();
      } else {
        waitForElement(currentStep.targetSelector, (el) => {
          if (stepRunIdRef.current !== myRunId) return;
          if (el) {
            scrollElementIntoComfortZone(el);
            updateSpotlight(currentStep.targetSelector, false);
          }
          actionCompletedStepRef.current = currentStep.id;
          resolveActionSettled();
        });
      }
    } else {
      resolveActionSettled();
    }

    // Minimum visual hold so short audio or fast fallback never skips a step prematurely
    const minVisualHoldMs = Math.max(2600, Math.round((currentStep.duration * 0.55) / currentSpeed));
    const minHoldPromise = new Promise<void>(resolve => {
      window.setTimeout(resolve, minVisualHoldMs);
    });

    // Narration or silent timer promise
    const pacingPromise = (async () => {
      if (isNarrationEnabled) {
        const result = await narrateStep(
          currentStep.narration,
          currentStep.id,
          narrationEngine,
          (status) => {
            if (stepRunIdRef.current === myRunId) {
              setEngineStatus(status);
            }
          },
          currentSpeed
        );
        if (result.cancelled || stepRunIdRef.current !== myRunId) return;

        // If audio failed to produce real duration, fall back to step duration
        if (result.durationMs < 800) {
          await new Promise<void>(r =>
            window.setTimeout(r, Math.max(2500, Math.round(currentStep.duration / currentSpeed)))
          );
        } else {
          // Natural breathing pause after narration finishes
          await new Promise<void>(r => window.setTimeout(r, Math.round(600 / currentSpeed)));
        }
      } else {
        setEngineStatus('idle');
        const adjustedDuration = Math.max(1500, Math.round(currentStep.duration / currentSpeed));
        await new Promise<void>(r => {
          advanceTimerRef.current = window.setTimeout(r, adjustedDuration);
        });
      }
    })();

    // Auto-advance only when action settled + min visual hold + narration/timer are ALL complete
    if (isAutoPlay && currentStepIndex < script.length - 1) {
      Promise.all([actionSettledPromise, minHoldPromise, pacingPromise]).then(() => {
        if (
          stepRunIdRef.current === myRunId &&
          !isPausedRef.current &&
          !isExploreModeRef.current &&
          isAutoPlayRef.current
        ) {
          actionCompletedStepRef.current = null;
          setCurrentStepIndex(prev => Math.min(script.length - 1, prev + 1));
        }
      });
    }

    return () => {
      clearAllStepTimers();
      cancelScrollAnimation();
    };
  }, [
    isOpen,
    currentStep?.id,
    currentStepIndex,
    isPaused,
    isExploreMode,
    isAutoPlay,
    isNarrationEnabled,
    narrationEngine,
    speed,
    replayTick
  ]);

  // Compute clamped tooltip coordinates using measured tooltip dimensions
  const tooltipPos = useMemo(() => {
    const { vw, vh } = viewport;
    const dockReserveBottom = vw < 768 ? 116 : 96;
    const topMargin = 16;
    const sideMargin = vw < 768 ? 8 : 20;
    const w = vw < 768 ? vw - 16 : Math.min(tooltipSize.width || 360, vw - 32);
    const h = isTooltipMinimized ? 56 : Math.min(tooltipSize.height || 240, vh - dockReserveBottom - 32);

    if (!spotlightBox || isExploreMode) {
      return {
        top: topMargin + 8,
        left: vw < 768 ? 8 : vw - w - sideMargin
      };
    }

    if (vw < 768) {
      const belowTop = spotlightBox.top + spotlightBox.height + 12;
      const aboveTop = spotlightBox.top - h - 12;
      let top = topMargin;
      if (belowTop + h <= vh - dockReserveBottom) {
        top = belowTop;
      } else if (aboveTop >= topMargin) {
        top = aboveTop;
      }
      return {
        top: Math.max(topMargin, Math.min(top, vh - h - dockReserveBottom)),
        left: 8
      };
    }

    const gap = 18;
    const maxTop = vh - h - dockReserveBottom;
    const clampLeft = (l: number) => Math.max(sideMargin, Math.min(l, vw - w - sideMargin));
    const clampTop = (t: number) => Math.max(topMargin, Math.min(t, maxTop));

    // 1. Below spotlight
    if (spotlightBox.top + spotlightBox.height + gap + h <= vh - dockReserveBottom) {
      return {
        top: clampTop(spotlightBox.top + spotlightBox.height + gap),
        left: clampLeft(spotlightBox.left)
      };
    }
    // 2. Above spotlight
    if (spotlightBox.top - gap - h >= topMargin) {
      return {
        top: clampTop(spotlightBox.top - gap - h),
        left: clampLeft(spotlightBox.left)
      };
    }
    // 3. Right of spotlight
    if (spotlightBox.left + spotlightBox.width + gap + w <= vw - sideMargin) {
      return {
        top: clampTop(spotlightBox.top),
        left: clampLeft(spotlightBox.left + spotlightBox.width + gap)
      };
    }
    // 4. Left of spotlight
    if (spotlightBox.left - gap - w >= sideMargin) {
      return {
        top: clampTop(spotlightBox.top),
        left: clampLeft(spotlightBox.left - gap - w)
      };
    }

    // 5. Large container covering most of the screen: pick top-right or top-left corner farthest from spotlight center
    const spotCenterX = spotlightBox.left + spotlightBox.width / 2;
    return {
      top: topMargin + 8,
      left: spotCenterX > vw * 0.55 ? sideMargin : vw - w - sideMargin
    };
  }, [spotlightBox, tooltipSize, viewport, isTooltipMinimized, isExploreMode]);

  const handleNext = useCallback(() => {
    stepRunIdRef.current++;
    clearAllStepTimers();
    cancelScrollAnimation();
    stopNarration();
    setIsExploreMode(false);
    setIsPaused(false);
    actionCompletedStepRef.current = null;
    if (currentStepIndex < script.length - 1) {
      setCurrentStepIndex(prev => prev + 1);
    } else {
      onClose();
    }
  }, [currentStepIndex, script.length, onClose, clearAllStepTimers, cancelScrollAnimation]);

  const handlePrev = useCallback(() => {
    stepRunIdRef.current++;
    clearAllStepTimers();
    cancelScrollAnimation();
    stopNarration();
    setIsExploreMode(false);
    setIsPaused(false);
    actionCompletedStepRef.current = null;
    setCurrentStepIndex(prev => Math.max(0, prev - 1));
  }, [clearAllStepTimers, cancelScrollAnimation]);

  const jumpToStep = useCallback((index: number) => {
    const clamped = Math.max(0, Math.min(script.length - 1, index));
    stepRunIdRef.current++;
    clearAllStepTimers();
    cancelScrollAnimation();
    stopNarration();
    setIsExploreMode(false);
    setIsPaused(false);
    setShowChapters(false);
    actionCompletedStepRef.current = null;
    setCurrentStepIndex(clamped);
  }, [script.length, clearAllStepTimers, cancelScrollAnimation]);

  const handleRestart = useCallback(() => {
    stepRunIdRef.current++;
    clearAllStepTimers();
    cancelScrollAnimation();
    stopNarration();
    stopLiveChat();
    actionCompletedStepRef.current = null;
    setCurrentStepIndex(0);
    setIsPaused(false);
    setIsExploreMode(false);
    setIsLiveChatOpen(false);
    setShowChapters(false);
    onTabChange('dashboard');
    onSubTabChange('fields');
    setEngineStatus('idle');
  }, [clearAllStepTimers, cancelScrollAnimation, onTabChange, onSubTabChange]);

  const togglePause = useCallback(() => {
    setIsExploreMode(false);
    setIsPaused(prev => {
      const next = !prev;
      if (next) {
        stepRunIdRef.current++;
        clearAllStepTimers();
        cancelScrollAnimation();
        stopNarration();
      }
      return next;
    });
  }, [clearAllStepTimers, cancelScrollAnimation]);

  const toggleExploreMode = useCallback(() => {
    setIsExploreMode(prev => {
      const next = !prev;
      if (next) {
        stepRunIdRef.current++;
        clearAllStepTimers();
        cancelScrollAnimation();
        stopNarration();
      } else {
        setIsPaused(false);
      }
      return next;
    });
  }, [clearAllStepTimers, cancelScrollAnimation]);

  const replayCurrentStep = useCallback((restartAction: boolean) => {
    if (!currentStep) return;
    stepRunIdRef.current++;
    clearAllStepTimers();
    cancelScrollAnimation();
    stopNarration();
    setIsPaused(false);
    setIsExploreMode(false);
    if (restartAction) {
      actionCompletedStepRef.current = null;
    }
    setReplayTick(v => v + 1);
  }, [currentStep, clearAllStepTimers, cancelScrollAnimation]);

  const toggleNarration = useCallback(() => {
    const nextEnabled = !isNarrationEnabled;
    setIsNarrationEnabled(nextEnabled);
    stepRunIdRef.current++;
    clearAllStepTimers();
    stopNarration();
    if (!nextEnabled) {
      setEngineStatus('idle');
    }
  }, [isNarrationEnabled, clearAllStepTimers]);

  const cycleSpeed = useCallback(() => {
    setSpeed(prev => {
      const idx = SPEED_OPTIONS.indexOf(prev);
      return SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
    });
  }, []);

  const toggleLiveChat = useCallback(() => {
    if (isLiveChatOpen) {
      stopLiveChat();
      setIsListening(false);
      setIsLiveChatOpen(false);
    } else {
      stepRunIdRef.current++;
      clearAllStepTimers();
      setIsPaused(true);
      stopNarration();
      startLiveChat((audio) => {
        playStreamingAudio(audio);
      }, ARCHITECTURE_GROUNDING);
      setIsListening(true);
      setIsLiveChatOpen(true);
    }
  }, [isLiveChatOpen, clearAllStepTimers]);

  // Keyboard shortcuts for reliable walkthrough control
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      const isEditable = tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable;

      if (e.key === 'Escape') {
        if (showChapters) {
          e.preventDefault();
          setShowChapters(false);
          return;
        }
        if (isLiveChatOpen) {
          e.preventDefault();
          toggleLiveChat();
          return;
        }
      }

      if (isEditable || isExploreMode) return;

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      } else if (e.key === ' ' && tag !== 'button') {
        e.preventDefault();
        togglePause();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, showChapters, isLiveChatOpen, isExploreMode, handleNext, handlePrev, togglePause, toggleLiveChat]);

  if (!isOpen) return null;

  const progressPct = ((currentStepIndex + 1) / Math.max(1, script.length)) * 100;
  const activeChapter = chapters[currentChapterIndex];

  return (
    <div className="demo-overlay" role="region" aria-label="Guided Product Walkthrough">
      {/* Persistent Backdrop when no specific element is spotlighted */}
      {!spotlightBox && !isExploreMode && (
        <div className="demo-backdrop" aria-hidden="true" />
      )}

      {/* Spotlight Cutout */}
      {spotlightBox && (
        <motion.div
          className={`demo-spotlight ${isExploreMode ? 'explore-mode' : ''}`}
          initial={false}
          animate={{
            top: spotlightBox.top,
            left: spotlightBox.left,
            width: spotlightBox.width,
            height: spotlightBox.height,
            opacity: 1
          }}
          transition={{
            type: 'spring',
            stiffness: 300,
            damping: 32,
            mass: 0.75
          }}
        />
      )}

      {/* Click Target Ripple Indicator */}
      <AnimatePresence>
        {clickPulse && (
          <motion.div
            key={clickPulse.key}
            className="demo-click-ripple"
            style={{ top: clickPulse.y, left: clickPulse.x }}
            initial={{ scale: 0.35, opacity: 0.95 }}
            animate={{ scale: 2.2, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.55, ease: 'easeOut' }}
            onAnimationComplete={() => setClickPulse(null)}
          />
        )}
      </AnimatePresence>

      {/* Persistent Narration Card */}
      {currentStep && (
        <motion.div
          ref={tooltipRef}
          className={`demo-tooltip ${isTooltipMinimized ? 'minimized' : ''}`}
          initial={false}
          animate={{
            top: tooltipPos.top,
            left: tooltipPos.left,
            opacity: 1
          }}
          transition={{
            type: 'spring',
            stiffness: 290,
            damping: 30,
            mass: 0.8
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="demo-step-pill">
                {currentStepIndex + 1} / {script.length}
              </span>
              <span className="demo-phase-label truncate" title={currentStep.phase}>
                {activeChapter?.shortPhase || currentStep.phase}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setIsTooltipMinimized(v => !v)}
              className="demo-card-icon-btn"
              title={isTooltipMinimized ? 'Expand narration card' : 'Minimize narration card'}
              aria-label={isTooltipMinimized ? 'Expand narration card' : 'Minimize narration card'}
            >
              {isTooltipMinimized ? <Maximize2 size={14} /> : <Minimize2 size={14} />}
            </button>
          </div>

          {!isTooltipMinimized && (
            <>
              <motion.div
                key={currentStep.id}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18 }}
                className="mt-2.5"
              >
                <p className="demo-narration">{currentStep.narration}</p>

                {currentStep.speakerNotes && (
                  <div className="demo-speaker-note">
                    <Info size={13} className="shrink-0 mt-0.5 text-indigo-300" />
                    <span>{currentStep.speakerNotes}</span>
                  </div>
                )}
              </motion.div>

              <div className="mt-3.5 pt-3 border-t border-white/10 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={toggleExploreMode}
                  className={`demo-card-action-btn ${isExploreMode ? 'active-explore' : 'secondary'}`}
                  title="Pause the tour and unlock the screen so you can click around freely"
                >
                  <Hand size={14} />
                  <span>{isExploreMode ? 'Resume Guided Tour' : 'Explore Screen'}</span>
                </button>

                {(!isAutoPlay || isPaused || isExploreMode) && (
                  <button
                    type="button"
                    onClick={handleNext}
                    className="demo-card-action-btn primary"
                  >
                    <span>Next</span>
                    <SkipForward size={14} />
                  </button>
                )}
              </div>
            </>
          )}
        </motion.div>
      )}

      {/* Bottom Broadcast Control Dock */}
      <div className="demo-controls" role="toolbar" aria-label="Walkthrough playback controls">
        {/* Interactive Scrubber Rail */}
        <div
          className="demo-progress-track"
          role="slider"
          aria-label="Walkthrough progress"
          aria-valuemin={1}
          aria-valuemax={script.length}
          aria-valuenow={currentStepIndex + 1}
          tabIndex={0}
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
            jumpToStep(Math.round(ratio * (script.length - 1)));
          }}
        >
          <div className="demo-progress-fill" style={{ width: `${progressPct}%` }} />
          {chapters.slice(1).map((c) => (
            <div
              key={c.firstIndex}
              className="demo-progress-tick"
              style={{ left: `${(c.firstIndex / script.length) * 100}%` }}
              title={c.phase}
            />
          ))}
        </div>

        {/* Group 1: Chapter Selector */}
        <div className="relative" ref={chaptersMenuRef}>
          <button
            type="button"
            className={`demo-dock-btn chapter-btn ${showChapters ? 'active' : ''}`}
            onClick={() => setShowChapters(v => !v)}
            aria-expanded={showChapters}
            aria-haspopup="listbox"
            title="Jump to chapter"
          >
            <ListOrdered size={16} className="shrink-0 text-indigo-300" />
            <span className="hidden sm:inline truncate max-w-44 font-semibold">
              {activeChapter?.shortPhase || 'Chapters'}
            </span>
            <span className="demo-dock-badge">
              {currentStepIndex + 1}/{script.length}
            </span>
            <ChevronUp
              size={14}
              className={`shrink-0 transition-transform ${showChapters ? 'rotate-180' : ''}`}
            />
          </button>

          {showChapters && (
            <div className="demo-chapters-popover" role="listbox" aria-label="Walkthrough chapters">
              <div className="px-3.5 py-2 border-b border-white/10 flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                  Chapters ({chapters.length})
                </span>
                <span className="text-[11px] text-slate-400">
                  Step {currentStepIndex + 1} of {script.length}
                </span>
              </div>
              <div className="max-h-72 overflow-y-auto py-1">
                {chapters.map((c, i) => {
                  const isCurrent = i === currentChapterIndex;
                  return (
                    <button
                      type="button"
                      role="option"
                      aria-selected={isCurrent}
                      key={c.firstIndex}
                      onClick={() => jumpToStep(c.firstIndex)}
                      className={`demo-chapter-item ${isCurrent ? 'current' : ''}`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="demo-chapter-num">{i + 1}</span>
                        <span className="truncate">{c.shortPhase}</span>
                      </div>
                      <span className="text-[11px] text-slate-400 shrink-0 ml-2">
                        {c.count} {c.count === 1 ? 'step' : 'steps'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="demo-dock-divider" />

        {/* Group 2: Transport Controls */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            className="demo-dock-icon-btn"
            onClick={handleRestart}
            title="Restart walkthrough from Step 1"
            aria-label="Restart walkthrough"
          >
            <RotateCcw size={16} />
          </button>

          <button
            type="button"
            className="demo-dock-icon-btn"
            onClick={handlePrev}
            disabled={currentStepIndex === 0}
            title="Previous step (Left Arrow)"
            aria-label="Previous step"
          >
            <SkipBack size={17} />
          </button>

          <button
            type="button"
            className={`demo-play-btn ${isPaused || isExploreMode ? 'paused' : 'playing'}`}
            onClick={togglePause}
            title={isPaused || isExploreMode ? 'Resume walkthrough (Space)' : 'Pause walkthrough (Space)'}
            aria-label={isPaused || isExploreMode ? 'Resume walkthrough' : 'Pause walkthrough'}
          >
            {isPaused || isExploreMode ? (
              <Play size={18} fill="currentColor" />
            ) : (
              <Pause size={18} fill="currentColor" />
            )}
          </button>

          <button
            type="button"
            className="demo-dock-icon-btn"
            onClick={handleNext}
            title="Next step (Right Arrow)"
            aria-label="Next step"
          >
            <SkipForward size={17} />
          </button>
        </div>

        <div className="demo-dock-divider hidden md:block" />

        {/* Group 3: Mode, Speed & Explore */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setIsAutoPlay(v => !v);
              setIsExploreMode(false);
            }}
            className={`demo-dock-pill ${isAutoPlay ? 'active' : ''}`}
            title={isAutoPlay ? 'Auto-advance enabled (click for Manual mode)' : 'Manual step mode (click for Auto-advance)'}
            aria-pressed={isAutoPlay}
          >
            <span>{isAutoPlay ? 'Auto' : 'Manual'}</span>
          </button>

          <button
            type="button"
            onClick={cycleSpeed}
            className="demo-dock-pill"
            title="Cycle playback and narration speed"
            aria-label={`Playback speed ${speed}x`}
          >
            <span>{speed}×</span>
          </button>

          <button
            type="button"
            onClick={toggleExploreMode}
            className={`demo-dock-pill hidden sm:inline-flex ${isExploreMode ? 'explore-active' : ''}`}
            title="Unlock screen to interact with the live app"
            aria-pressed={isExploreMode}
          >
            <Hand size={14} />
            <span className="hidden lg:inline">{isExploreMode ? 'Exploring' : 'Explore'}</span>
          </button>
        </div>

        <div className="demo-dock-divider hidden sm:block" />

        {/* Group 4: Audio & Co-Presenter */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={toggleNarration}
            className={`demo-dock-pill ${isNarrationEnabled ? 'active' : ''}`}
            title={isNarrationEnabled ? 'Mute voice narration' : 'Enable voice narration'}
            aria-pressed={isNarrationEnabled}
          >
            {isNarrationEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
            <span className="hidden md:inline">
              {!isNarrationEnabled
                ? 'Muted'
                : engineStatus === 'cloud'
                  ? 'Cloud'
                  : engineStatus === 'local' || engineStatus === 'static'
                    ? 'Neural'
                    : engineStatus === 'loading'
                      ? 'Syncing'
                      : 'Voice'}
            </span>
          </button>

          {isNarrationEnabled && (
            <button
              type="button"
              onClick={() => replayCurrentStep(false)}
              className="demo-dock-icon-btn hidden lg:inline-flex"
              title="Replay voice for current step"
              aria-label="Replay current step narration"
            >
              <RotateCcw size={14} />
            </button>
          )}

          {isNarrationEnabled && (
            <select
              aria-label="Narration voice engine"
              className="demo-engine-select hidden xl:block"
              value={narrationEngine}
              onChange={(e) => {
                setNarrationEngine(e.target.value as 'gemini' | 'piper');
                replayCurrentStep(false);
              }}
              title="Select primary voice engine"
            >
              <option value="gemini">Aoede (Cloud)</option>
              <option value="piper">Kokoro (Local)</option>
            </select>
          )}

          <button
            type="button"
            data-demo="ask-ai-btn"
            className={`demo-dock-pill ${isLiveChatOpen ? 'active' : ''}`}
            onClick={toggleLiveChat}
            title="Open Live AI Co-Presenter voice Q&A"
            aria-pressed={isLiveChatOpen}
          >
            <Mic size={15} className={isListening ? 'text-indigo-300' : ''} />
            <span className="hidden sm:inline">Ask AI</span>
          </button>
        </div>

        <div className="demo-dock-divider" />

        {/* Exit Button */}
        <button
          type="button"
          className="demo-dock-icon-btn exit-btn"
          onClick={onClose}
          title="Exit Guided Walkthrough"
          aria-label="Exit Guided Walkthrough"
        >
          <X size={18} />
        </button>
      </div>

      {/* Ask AI Side Panel */}
      <AnimatePresence>
        {isLiveChatOpen && (
          <motion.div
            className="demo-ask-ai-panel"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5 text-indigo-300">
                <Mic size={18} />
                <span className="text-xs font-bold uppercase tracking-wider">Live AI Co-Presenter</span>
              </div>
              <button
                type="button"
                onClick={toggleLiveChat}
                className="demo-card-icon-btn"
                aria-label="Close Live AI Co-Presenter"
              >
                <X size={16} />
              </button>
            </div>
            <p className="text-sm text-slate-200 leading-relaxed mb-4">
              Ask a question aloud about the SQL Server EAV schema, the 8,192-bit HDC engine, Suggested Collections, or field pruning.
            </p>
            <div className="bg-slate-900/90 rounded-xl p-4 border border-white/10">
              <div className="text-[11px] font-bold text-slate-400 uppercase mb-1.5 tracking-wider">
                Active Architecture Context
              </div>
              <div className="text-xs text-slate-200 leading-relaxed">
                Each event and employee profile is projected into an aligned 4-slot weighted 8,192-bit hypervector (Department: 3, CallType: 2, Location: 2, Priority: 2) and ranked via bitwise XOR and PopCount Hamming similarity.
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default DemoOverlay;
