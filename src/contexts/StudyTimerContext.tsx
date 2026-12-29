import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  db,
  DEFAULT_STUDY_GOAL,
  getStudyGoal,
  getStudyGoalSync,
  recordDailyDelta,
  saveStudyGoal,
} from '../db/database';
import type { StudyGoalConfig } from '../types';

export type TimerMode = 'focus' | 'break';

const BREAK_MINUTES = 5;
const DEFAULT_DOC_TITLE = 'Math2Lab — 考研数学二零基础学习台';

function playGentleChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99]; // C5 - E5 - G5 soft chord
    const now = ctx.currentTime;
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);
      gain.gain.setValueAtTime(0.001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.12, now + idx * 0.14 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.14 + 0.65);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.7);
    });
    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1500);
  } catch {
    // Browser may block Web Audio without gesture; silently ignore
  }
}

export function formatTimerClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

interface StudyTimerContextValue {
  goal: StudyGoalConfig;
  updateGoal: (patch: Partial<StudyGoalConfig>) => Promise<void>;
  mode: TimerMode;
  secondsLeft: number;
  running: boolean;
  isSessionActive: boolean;
  justFinished: TimerMode | null;
  dismissFinished: () => void;
  start: () => void;
  pause: () => void;
  toggle: () => void;
  reset: () => void;
  switchMode: (nextMode: TimerMode) => void;
  selectFocusMinutes: (minutes: number) => Promise<void>;
}

const StudyTimerContext = createContext<StudyTimerContextValue | null>(null);

export const StudyTimerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [goal, setGoal] = useState<StudyGoalConfig>(() => getStudyGoalSync());
  const [mode, setMode] = useState<TimerMode>('focus');
  const [secondsLeft, setSecondsLeft] = useState<number>(() => getStudyGoalSync().pomodoroMinutes * 60);
  const [running, setRunning] = useState(false);
  const [justFinished, setJustFinished] = useState<TimerMode | null>(null);

  const endTimeRef = useRef<number | null>(null);
  const modeRef = useRef<TimerMode>(mode);
  const goalRef = useRef<StudyGoalConfig>(goal);
  const hasInteractedRef = useRef<boolean>(false);
  modeRef.current = mode;
  goalRef.current = goal;

  // Hydrate from IndexedDB on initial mount (never overwrite once user interacts)
  useEffect(() => {
    getStudyGoal().then((loaded) => {
      setGoal(loaded);
      if (!hasInteractedRef.current) {
        setSecondsLeft(loaded.pomodoroMinutes * 60);
      }
    });
  }, []);

  // React to cloud Gist pulls that update db.settings('studyGoal')
  const dbGoalRec = useLiveQuery(() => db.settings.get('studyGoal'), []);
  useEffect(() => {
    if (!dbGoalRec?.value) return;
    try {
      const parsed = JSON.parse(dbGoalRec.value) as Partial<StudyGoalConfig>;
      const merged: StudyGoalConfig = {
        examTitle: parsed.examTitle?.trim() || DEFAULT_STUDY_GOAL.examTitle,
        examDate: parsed.examDate || DEFAULT_STUDY_GOAL.examDate,
        dailyTarget:
          typeof parsed.dailyTarget === 'number' && parsed.dailyTarget >= 1
            ? parsed.dailyTarget
            : DEFAULT_STUDY_GOAL.dailyTarget,
        pomodoroMinutes:
          typeof parsed.pomodoroMinutes === 'number' && parsed.pomodoroMinutes >= 5
            ? parsed.pomodoroMinutes
            : DEFAULT_STUDY_GOAL.pomodoroMinutes,
      };
      setGoal(merged);
    } catch {
      // Ignore malformed stored JSON
    }
  }, [dbGoalRec?.value]);

  // Drift-free countdown tick
  useEffect(() => {
    if (!running) {
      endTimeRef.current = null;
      return;
    }

    if (endTimeRef.current === null) {
      endTimeRef.current = Date.now() + secondsLeft * 1000;
    }

    const tick = () => {
      if (endTimeRef.current === null) return;
      const remaining = Math.max(0, Math.ceil((endTimeRef.current - Date.now()) / 1000));
      setSecondsLeft(remaining);

      if (remaining <= 0) {
        endTimeRef.current = null;
        setRunning(false);
        playGentleChime();
        const finishedMode = modeRef.current;
        setJustFinished(finishedMode);

        if (finishedMode === 'focus') {
          void recordDailyDelta({ pomodorosCompleted: 1 });
          setMode('break');
          setSecondsLeft(BREAK_MINUTES * 60);
        } else {
          setMode('focus');
          setSecondsLeft(goalRef.current.pomodoroMinutes * 60);
        }
      }
    };

    const id = window.setInterval(tick, 500);
    const onVisible = () => {
      if (document.visibilityState === 'visible') tick();
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [running]);

  // Reflect active countdown in browser tab title
  useEffect(() => {
    if (running) {
      document.title = `${mode === 'focus' ? '🍅' : '☕'} ${formatTimerClock(secondsLeft)} · Math2Lab`;
    } else {
      document.title = DEFAULT_DOC_TITLE;
    }
    return () => {
      document.title = DEFAULT_DOC_TITLE;
    };
  }, [running, secondsLeft, mode]);

  const updateGoal = useCallback(async (patch: Partial<StudyGoalConfig>) => {
    const next: StudyGoalConfig = {
      ...goalRef.current,
      ...patch,
    };
    setGoal(next);
    await saveStudyGoal(next);
  }, []);

  const start = useCallback(() => {
    hasInteractedRef.current = true;
    setJustFinished(null);
    setSecondsLeft((prev) => {
      const next = prev <= 0 ? (modeRef.current === 'focus' ? goalRef.current.pomodoroMinutes * 60 : BREAK_MINUTES * 60) : prev;
      endTimeRef.current = Date.now() + next * 1000;
      return next;
    });
    setRunning(true);
  }, []);

  const pause = useCallback(() => {
    hasInteractedRef.current = true;
    if (endTimeRef.current !== null) {
      const remaining = Math.max(0, Math.ceil((endTimeRef.current - Date.now()) / 1000));
      setSecondsLeft(remaining);
      endTimeRef.current = null;
    }
    setRunning(false);
  }, []);

  const toggle = useCallback(() => {
    if (running) pause();
    else start();
  }, [running, pause, start]);

  const reset = useCallback(() => {
    hasInteractedRef.current = true;
    endTimeRef.current = null;
    setRunning(false);
    setJustFinished(null);
    setMode('focus');
    setSecondsLeft(goalRef.current.pomodoroMinutes * 60);
  }, []);

  const switchMode = useCallback((nextMode: TimerMode) => {
    hasInteractedRef.current = true;
    endTimeRef.current = null;
    setRunning(false);
    setJustFinished(null);
    setMode(nextMode);
    setSecondsLeft(nextMode === 'focus' ? goalRef.current.pomodoroMinutes * 60 : BREAK_MINUTES * 60);
  }, []);

  const selectFocusMinutes = useCallback(
    async (minutes: number) => {
      hasInteractedRef.current = true;
      await updateGoal({ pomodoroMinutes: minutes });
      if (!running) {
        setMode('focus');
        setSecondsLeft(minutes * 60);
        setJustFinished(null);
      }
    },
    [running, updateGoal]
  );

  const dismissFinished = useCallback(() => setJustFinished(null), []);
  const isSessionActive =
    running || mode === 'break' || secondsLeft < goal.pomodoroMinutes * 60;

  return (
    <StudyTimerContext.Provider
      value={{
        goal,
        updateGoal,
        mode,
        secondsLeft,
        running,
        isSessionActive,
        justFinished,
        dismissFinished,
        start,
        pause,
        toggle,
        reset,
        switchMode,
        selectFocusMinutes,
      }}
    >
      {children}
    </StudyTimerContext.Provider>
  );
};

export function useStudyTimer(): StudyTimerContextValue {
  const ctx = useContext(StudyTimerContext);
  if (!ctx) {
    throw new Error('useStudyTimer must be used within a StudyTimerProvider');
  }
  return ctx;
}
