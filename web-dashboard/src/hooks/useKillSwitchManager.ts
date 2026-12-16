import { useEffect, useCallback, useRef } from 'react';
import { useToast } from '../components/ui/Toast';
import { telemetry } from '../data/mockData';
import { CryptoUtilityService } from '../utils/crypto';

export const useKillSwitchManager = () => {
  const { isBreach, setBreachState, showToast } = useToast();
  const hasLogged = useRef(false);

  const activateKillSwitch = useCallback(async () => {
    setBreachState(true);
    showToast("EMERGENCY: KILL-SWITCH ENGAGED. FORCING ELEVATED MODE.");
    
    if (!hasLogged.current) {
      hasLogged.current = true;
      const interventionRecord = {
        event: "TIER_1_CONTAINMENT_BREACH",
        timestamp: new Date().toISOString(),
        action: "KILL_SWITCH_ACTIVATED",
        s_sys: telemetry.s_sys,
        actor: "Omni-Sentinel Core (AUTONOMOUS)",
        signature_type: "ECDSA_P384"
      };

      try {
        const signature = await CryptoUtilityService.signContainmentRecord(interventionRecord);
        console.log("[WORM Ledger] Anchored containment intervention block with signature:", signature);
        setTimeout(() => {
          showToast(`WORM Ledger Updated: ${signature.substring(0, 24)}...`);
        }, 3500); // Show after the first toast
      } catch (e) {
        console.error("Crypto signing failed", e);
      }
    }
  }, [setBreachState, showToast]);

  useEffect(() => {
    if (telemetry.s_sys >= 0.85 && !isBreach) {
      activateKillSwitch();
    }
  }, [telemetry.s_sys, isBreach, activateKillSwitch]);

  return { isBreach, activateKillSwitch };
};
