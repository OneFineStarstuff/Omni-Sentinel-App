import { useEffect, useRef } from 'react';
import { useToast } from '../components/ui/Toast';
import { telemetry } from '../data/mockData';

export const usePDoomMonitor = (threshold: number = 30.0) => {
  const { showToast } = useToast();
  const history = useRef<number[]>([]);
  const hasAlerted = useRef(false);

  useEffect(() => {
    // In a real scenario, this would track actual telemetry over a 60 min window.
    // For this mock, we append the current telemetry value and simulate the trend check.
    history.current.push(telemetry.p_doom_2026);
    if (history.current.length > 60) history.current.shift();

    const isTrendingUp = history.current.length > 5 && 
                         history.current[history.current.length - 1] > history.current[0];
                         
    if (telemetry.p_doom_2026 > threshold && isTrendingUp && !hasAlerted.current) {
      showToast(`CRITICAL ALARM: p(doom) index sustained upward trend > ${threshold}%`);
      hasAlerted.current = true;
    }
  }, [telemetry.p_doom_2026, threshold, showToast]);

  return { currentPDoom: telemetry.p_doom_2026, threshold };
};
