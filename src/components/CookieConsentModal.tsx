import React, { useState, useEffect } from 'react';
import {
  Cookie,
  ShieldCheck,
  MapPin,
  Camera,
  Mic,
  Bell,
  HardDrive,
  Cpu,
  BarChart3,
  X,
  Check,
  Sliders,
  Ban,
} from 'lucide-react';
import {
  AppPermissions,
  ConsentChoice,
  CONSENT_CHOICE_KEY,
  PERMISSIONS_STORAGE_KEY,
  getStoredPermissions,
  savePermissions,
} from '../lib/permissionsManager.ts';

export type CookiePermissions = AppPermissions;

interface CookieConsentModalProps {
  isOpen?: boolean;
  onClose?: () => void;
  onSavePermissions?: (permissions: CookiePermissions, choice?: ConsentChoice) => void;
}

export const CookieConsentModal: React.FC<CookieConsentModalProps> = ({
  isOpen: externalIsOpen = false,
  onClose,
  onSavePermissions,
}) => {
  const [permissions, setPermissions] = useState<CookiePermissions>(() => getStoredPermissions());
  const [showBanner, setShowBanner] = useState<boolean>(() => {
    if (externalIsOpen) return true;
    if (typeof window === 'undefined') return false;
    try {
      const savedChoice = localStorage.getItem(CONSENT_CHOICE_KEY);
      return !savedChoice;
    } catch {
      return true;
    }
  });
  const [showCustomize, setShowCustomize] = useState<boolean>(externalIsOpen);
  const [locationStatus, setLocationStatus] = useState<string>('');
  const [mediaStatus, setMediaStatus] = useState<string>('');
  const [storageStats, setStorageStats] = useState<{ usedKb: number; itemsCount: number }>({
    usedKb: 0,
    itemsCount: 0,
  });

  useEffect(() => {
    if (externalIsOpen) {
      setPermissions(getStoredPermissions());
      setShowBanner(true);
      setShowCustomize(true);
    }
  }, [externalIsOpen]);

  useEffect(() => {
    if (!showBanner) return;
    try {
      let totalBytes = 0;
      let count = 0;
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key) {
          const val = localStorage.getItem(key) || '';
          totalBytes += (key.length + val.length) * 2;
          count++;
        }
      }
      setStorageStats({ usedKb: Math.max(1, Math.round(totalBytes / 1024)), itemsCount: count });
    } catch {
      // ignore storage read errors
    }
  }, [showBanner]);

  const requestSelectedBrowserApis = async (target: CookiePermissions) => {
    if (typeof window === 'undefined') return;

    if (target.location && 'geolocation' in navigator) {
      try {
        navigator.geolocation.getCurrentPosition(
          (pos) => setLocationStatus(`Allowed (${pos.coords.latitude.toFixed(2)}, ${pos.coords.longitude.toFixed(2)})`),
          () => setLocationStatus('Blocked in browser'),
          { timeout: 6000 }
        );
      } catch {
        // ignore
      }
    }

    if ((target.microphone || target.camera) && navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: Boolean(target.microphone),
          video: Boolean(target.camera),
        });
        stream.getTracks().forEach((track) => track.stop());
        setMediaStatus('Granted');
      } catch {
        setMediaStatus('Blocked in browser');
      }
    }

    if (target.notifications && 'Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }
  };

  const commitChoice = (updated: CookiePermissions, choice: Exclude<ConsentChoice, null>) => {
    const finalState: CookiePermissions = {
      ...updated,
      essential: true,
      storage: true,
      mediaDevices: Boolean(updated.microphone || updated.camera),
      consentChoice: choice,
      hasConsented: true,
    };

    setPermissions(finalState);
    savePermissions(finalState);

    try {
      localStorage.setItem(PERMISSIONS_STORAGE_KEY, JSON.stringify(finalState));
      localStorage.setItem(CONSENT_CHOICE_KEY, choice);
    } catch {
      // ignore
    }

    if (onSavePermissions) {
      onSavePermissions(finalState, choice);
    }

    setShowBanner(false);
    setShowCustomize(false);
    if (onClose) onClose();
  };

  const handleToggle = (key: keyof CookiePermissions) => {
    if (key === 'essential' || key === 'storage') return;
    setPermissions((prev) => {
      const nextVal = !prev[key];
      const next: CookiePermissions = { ...prev, [key]: nextVal };
      if (key === 'microphone' || key === 'camera') {
        next.mediaDevices = Boolean(next.microphone || next.camera);
      }
      return next;
    });
  };

  const handleAllowAll = () => {
    const allAllowed: CookiePermissions = {
      ...permissions,
      essential: true,
      storage: true,
      microphone: true,
      camera: true,
      mediaDevices: true,
      location: true,
      notifications: true,
      gpuHardware: true,
      analytics: true,
      autoStartAccess: true,
      consentChoice: 'allow_all',
      hasConsented: true,
    };
    void requestSelectedBrowserApis(allAllowed);
    commitChoice(allAllowed, 'allow_all');
  };

  const handleAllowSelected = () => {
    if (!showCustomize) {
      setShowCustomize(true);
      return;
    }
    void requestSelectedBrowserApis(permissions);
    commitChoice(permissions, 'allow_selected');
  };

  const handleDeny = () => {
    const deniedState: CookiePermissions = {
      ...permissions,
      essential: true,
      storage: true,
      microphone: false,
      camera: false,
      mediaDevices: false,
      location: false,
      notifications: false,
      gpuHardware: true,
      analytics: false,
      autoStartAccess: false,
      consentChoice: 'deny',
      hasConsented: true,
    };
    commitChoice(deniedState, 'deny');
  };

  const handleDismissClose = () => {
    setShowBanner(false);
    setShowCustomize(false);
    if (onClose) onClose();
  };

  if (!showBanner) return null;

  const toggleRows: Array<{
    key: 'microphone' | 'camera' | 'location' | 'notifications' | 'gpuHardware' | 'analytics';
    title: string;
    desc: string;
    icon: React.ReactNode;
    activeClass: string;
    status?: string;
  }> = [
    {
      key: 'microphone',
      title: 'Microphone',
      desc: 'Voice Navigation, Podcast & AI Voice Studio.',
      icon: <Mic className="w-4 h-4 text-cyan-400 shrink-0" />,
      activeClass: 'bg-cyan-500',
      status: mediaStatus && permissions.microphone ? mediaStatus : undefined,
    },
    {
      key: 'camera',
      title: 'Camera',
      desc: 'Pro Camera, video recording & avatar selfies.',
      icon: <Camera className="w-4 h-4 text-pink-400 shrink-0" />,
      activeClass: 'bg-pink-500',
      status: mediaStatus && permissions.camera ? mediaStatus : undefined,
    },
    {
      key: 'location',
      title: 'Geographic Location',
      desc: 'Regional language & location-aware context.',
      icon: <MapPin className="w-4 h-4 text-emerald-400 shrink-0" />,
      activeClass: 'bg-emerald-500',
      status: locationStatus || undefined,
    },
    {
      key: 'notifications',
      title: 'Notifications',
      desc: 'Alerts when long AI renders finish.',
      icon: <Bell className="w-4 h-4 text-amber-400 shrink-0" />,
      activeClass: 'bg-amber-500',
    },
    {
      key: 'gpuHardware',
      title: 'WebGL & GPU Acceleration',
      desc: 'Smooth 3D engine & 60 FPS canvas graphics.',
      icon: <Cpu className="w-4 h-4 text-purple-400 shrink-0" />,
      activeClass: 'bg-purple-500',
    },
    {
      key: 'analytics',
      title: 'Performance Analytics',
      desc: 'Optional speed & error diagnostics.',
      icon: <BarChart3 className="w-4 h-4 text-indigo-400 shrink-0" />,
      activeClass: 'bg-indigo-500',
    },
  ];

  return (
    <div
      role="dialog"
      aria-labelledby="cookie-consent-title"
      className={
        showCustomize
          ? 'fixed inset-0 z-[10000] flex items-end sm:items-center justify-center p-3 sm:p-5 bg-slate-950/70 backdrop-blur-sm'
          : 'fixed bottom-4 left-4 right-4 sm:left-auto sm:right-5 sm:max-w-lg z-[10000]'
      }
    >
      <div className="w-full rounded-2xl bg-slate-900/95 border border-slate-700/90 text-slate-100 shadow-2xl overflow-hidden flex flex-col max-h-[88vh] backdrop-blur-xl">
        {/* Header */}
        <div className="p-4 border-b border-slate-800/80 bg-slate-950/70 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-cyan-500 to-indigo-600 p-0.5 flex items-center justify-center shrink-0">
              <div className="w-full h-full rounded-[10px] bg-slate-950 flex items-center justify-center">
                <Cookie className="w-4 h-4 text-cyan-400" />
              </div>
            </div>
            <div>
              <h2 id="cookie-consent-title" className="text-sm font-bold text-white leading-tight">
                Cookies & Access Permissions
              </h2>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Choose whether to allow all access, allow selected permissions, or deny optional access.
              </p>
            </div>
          </div>
          {(permissions.hasConsented || externalIsOpen) && (
            <button
              type="button"
              onClick={handleDismissClose}
              aria-label="Close permissions popup"
              className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Quick Summary or Expandable Selection Panel */}
        {!showCustomize ? (
          <div className="px-4 py-3 text-xs text-slate-300 flex items-start gap-2.5 bg-slate-900/80">
            <ShieldCheck className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              We use essential local storage to keep your workspace saved. Optional permissions like{' '}
              <span className="text-white font-semibold">Microphone, Camera & Location</span> are only activated if you choose{' '}
              <span className="text-cyan-300 font-semibold">Allow All</span> or{' '}
              <span className="text-indigo-300 font-semibold">Allow Selected</span>.
            </p>
          </div>
        ) : (
          <div className="p-4 overflow-y-auto space-y-2.5 bg-slate-900/90">
            {/* Essential row */}
            <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <HardDrive className="w-4 h-4 text-emerald-400 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white flex items-center gap-2">
                    <span>Essential Storage & Cookies</span>
                    <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800/60">
                      REQUIRED
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 truncate">
                    Saves your session & projects locally (~{storageStats.usedKb} KB, {storageStats.itemsCount} keys).
                  </p>
                </div>
              </div>
              <span className="text-[10px] font-mono font-bold text-emerald-400 shrink-0">Always On</span>
            </div>

            {toggleRows.map((row) => {
              const checked = Boolean(permissions[row.key]);
              return (
                <div
                  key={row.key}
                  className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {row.icon}
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white flex items-center gap-2 flex-wrap">
                        <span>{row.title}</span>
                        {row.status && (
                          <span className="text-[9px] font-mono text-cyan-300">({row.status})</span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400">{row.desc}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={checked}
                    aria-label={`Toggle ${row.title}`}
                    onClick={() => handleToggle(row.key)}
                    className={`w-11 h-6 rounded-full p-1 transition-colors relative shrink-0 cursor-pointer ${
                      checked ? row.activeClass : 'bg-slate-800'
                    }`}
                  >
                    <span
                      className={`block w-4 h-4 rounded-full bg-white shadow transition-transform ${
                        checked ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Cookie-style Action Footer: Deny | Allow Selected | Allow All */}
        <div className="p-3.5 border-t border-slate-800/80 bg-slate-950/85 flex flex-wrap items-center justify-between gap-2">
          <button
            id="consent-deny-btn"
            type="button"
            onClick={handleDeny}
            className="flex-1 sm:flex-initial px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-rose-950/80 text-slate-200 hover:text-rose-200 border border-slate-700 hover:border-rose-500/50 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <Ban className="w-3.5 h-3.5" />
            <span>Deny</span>
          </button>

          <div className="flex flex-1 sm:flex-initial items-center gap-2 justify-end">
            <button
              id="consent-allow-selected-btn"
              type="button"
              onClick={handleAllowSelected}
              className="flex-1 sm:flex-initial px-3.5 py-2 rounded-xl bg-indigo-600/85 hover:bg-indigo-600 text-white border border-indigo-500/60 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>{showCustomize ? 'Save & Allow Selected' : 'Allow Selected'}</span>
            </button>

            <button
              id="consent-allow-all-btn"
              type="button"
              onClick={handleAllowAll}
              className="flex-1 sm:flex-initial px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white text-xs font-bold shadow-md flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Allow All</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
