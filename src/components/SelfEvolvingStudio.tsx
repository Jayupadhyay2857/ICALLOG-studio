import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Sparkles,
  ShieldCheck,
  AlertTriangle,
  Play,
  RotateCcw,
  Trash2,
  Download,
  Copy,
  Check,
  Code2,
  Eye,
  Wrench,
  Lock,
  Unlock,
  Upload,
  CheckCircle2,
  XCircle,
  History,
  RefreshCw,
  FlaskConical,
  Rocket,
  GitCompare,
} from 'lucide-react';
import {
  EvolvedModule,
  EvolveSettings,
  EVOLVE_STARTERS,
  analyzeModuleSafetyAndSyntax,
  buildLocalFallbackModule,
  buildSandboxedSrcDoc,
  loadEvolvedModules,
  saveEvolvedModules,
  loadEvolveSettings,
  saveEvolveSettings,
} from '../lib/selfEvolveEngine.ts';
import {
  AstRefactorResult,
  AutomatedVerificationReport,
  computeCompactDiff,
  runAutonomousAstRefactor,
  runAutomatedVerificationSuite,
} from '../lib/astRefactorAndTestEngine.ts';
import { safeDownloadMedia } from '../lib/downloadHelper.ts';

interface SelfEvolvingStudioProps {
  onNotify: (title: string, desc: string, type: 'info' | 'success' | 'warning' | 'error') => void;
}

const CATEGORY_OPTIONS: Array<{ id: EvolvedModule['category']; label: string }> = [
  { id: 'tool', label: 'Interactive Tool' },
  { id: 'calculator', label: 'Calculator' },
  { id: 'tracker', label: 'Tracker / List' },
  { id: 'game', label: 'Mini-Game' },
  { id: 'utility', label: 'Utility' },
  { id: 'creative', label: 'Creative Widget' },
];

export const SelfEvolvingStudio: React.FC<SelfEvolvingStudioProps> = ({ onNotify }) => {
  const [modules, setModules] = useState<EvolvedModule[]>(() => loadEvolvedModules());
  const [settings, setSettings] = useState<EvolveSettings>(() => loadEvolveSettings());
  const [selectedId, setSelectedId] = useState<string | null>(() => {
    const initial = loadEvolvedModules();
    return initial[0]?.id || null;
  });

  const [prompt, setPrompt] = useState('');
  const [category, setCategory] = useState<EvolvedModule['category']>('tool');
  const [feedback, setFeedback] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [viewMode, setViewMode] = useState<'preview' | 'code' | 'pipeline' | 'history'>('preview');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [runtimeError, setRuntimeError] = useState<string | null>(null);
  const [sandboxStatus, setSandboxStatus] = useState<'idle' | 'ready' | 'error'>('idle');
  const [autoHealTriedForId, setAutoHealTriedForId] = useState<Record<string, boolean>>({});
  const [backendOnline, setBackendOnline] = useState<boolean | null>(null);
  const [lastRefactorById, setLastRefactorById] = useState<Record<string, AstRefactorResult>>({});
  const [lastDiffById, setLastDiffById] = useState<Record<string, { before: string; after: string }>>({});
  const [reportById, setReportById] = useState<Record<string, AutomatedVerificationReport>>({});
  const [isDeploying, setIsDeploying] = useState(false);

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const activeModule = useMemo(
    () => modules.find((m) => m.id === selectedId) || null,
    [modules, selectedId]
  );

  // Persist modules & settings cleanly
  useEffect(() => {
    saveEvolvedModules(modules);
  }, [modules]);

  useEffect(() => {
    saveEvolveSettings(settings);
  }, [settings]);

  // Check whether live backend API is available (full-stack vs static Netlify host)
  useEffect(() => {
    let active = true;
    fetch('/api/health', { cache: 'no-store' })
      .then((res) => {
        const ct = res.headers.get('content-type') || '';
        if (active) setBackendOnline(res.ok && ct.includes('application/json'));
      })
      .catch(() => {
        if (active) setBackendOnline(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Reset sandbox error state when switching modules
  useEffect(() => {
    setRuntimeError(null);
    setSandboxStatus(activeModule ? 'idle' : 'idle');
  }, [selectedId, activeModule?.version]);

  // Listen strictly to messages originating from our sandboxed preview iframe
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (!iframeRef.current || event.source !== iframeRef.current.contentWindow) return;
      const data = event.data;
      if (!data || data.source !== 'icallog_evolve_sandbox') return;
      if (!activeModule || data.moduleId !== activeModule.id) return;

      if (data.type === 'ready') {
        setSandboxStatus('ready');
      } else if (data.type === 'runtime_error') {
        const msg = String(data.message || 'Runtime error').slice(0, 400);
        setRuntimeError(msg);
        setSandboxStatus('error');
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [activeModule]);

  const callEvolveBackend = async (payload: {
    prompt: string;
    category: EvolvedModule['category'];
    previousCode?: string;
    feedback?: string;
    runtimeError?: string;
  }) => {
    try {
      const res = await fetch('/api/ai/evolve-module', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const ct = res.headers.get('content-type') || '';
      if (res.ok && ct.includes('application/json')) {
        const data = await res.json();
        if (data?.success && data?.module?.code) {
          return {
            title: String(data.module.title || payload.prompt.slice(0, 48)),
            description: String(data.module.description || 'Sandboxed interactive module.'),
            icon: String(data.module.icon || '⚡'),
            category: (data.module.category || payload.category) as EvolvedModule['category'],
            code: String(data.module.code),
            source: 'gemini-helium' as const,
          };
        }
      }
    } catch {
      // fall back to local template engine cleanly
    }

    const local = buildLocalFallbackModule(payload.prompt, payload.category);
    return { ...local, source: 'local-engine' as const };
  };

  const handleGenerateNew = async (customPrompt?: string, customCategory?: EvolvedModule['category']) => {
    const cleanPrompt = (customPrompt ?? prompt).trim();
    const targetCat = customCategory ?? category;
    if (cleanPrompt.length < 3) {
      onNotify('Add Feature Idea', 'Please describe the feature you want to create (at least 3 characters).', 'warning');
      return;
    }

    setIsGenerating(true);
    try {
      const result = await callEvolveBackend({ prompt: cleanPrompt, category: targetCat });
      let safety = analyzeModuleSafetyAndSyntax(result.code);
      let finalCode = result.code;
      let finalSource = result.source;

      // Automatic pre-flight repair if AI code failed syntax/safety scan
      if (safety.status === 'blocked' && result.source === 'gemini-helium') {
        const repaired = await callEvolveBackend({
          prompt: cleanPrompt,
          category: targetCat,
          previousCode: result.code,
          runtimeError: safety.errors.join(' | '),
        });
        const repairedSafety = analyzeModuleSafetyAndSyntax(repaired.code);
        if (repairedSafety.status !== 'blocked') {
          finalCode = repaired.code;
          safety = repairedSafety;
          finalSource = repaired.source;
        } else {
          const fallback = buildLocalFallbackModule(cleanPrompt, targetCat);
          finalCode = fallback.code;
          safety = analyzeModuleSafetyAndSyntax(finalCode);
          finalSource = 'local-engine';
        }
      }

      let initialNote = 'Initial evolved build';
      let refactorResult: AstRefactorResult | null = null;
      if (settings.autoAstRefactor) {
        refactorResult = runAutonomousAstRefactor(finalCode);
        if (refactorResult.changed) {
          finalCode = refactorResult.refactoredCode;
          safety = analyzeModuleSafetyAndSyntax(finalCode);
          initialNote = `Initial build + AST refactored (${refactorResult.appliedTransforms.map((t) => t.rule).join(', ')})`;
        }
      }

      const initialReport = runAutomatedVerificationSuite(finalCode, null, false);
      const now = new Date().toISOString();
      const newMod: EvolvedModule = {
        id: `evo_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        title: result.title,
        description: result.description,
        prompt: cleanPrompt,
        category: result.category,
        icon: result.icon,
        code: finalCode,
        version: 1,
        versions: [
          {
            version: 1,
            code: finalCode,
            note: initialNote,
            createdAt: now,
            safetyScore: safety.score,
          },
        ],
        enabled: true,
        approved: !settings.requireApproval,
        source: finalSource,
        safety,
        deployStatus: initialReport.readyForDeploy ? 'verified' : 'blocked',
        deployLog: [],
        createdAt: now,
        updatedAt: now,
      };

      setModules((prev) => [newMod, ...prev]);
      if (refactorResult) {
        setLastRefactorById((prev) => ({ ...prev, [newMod.id]: refactorResult! }));
      }
      setReportById((prev) => ({ ...prev, [newMod.id]: initialReport }));
      setSelectedId(newMod.id);
      setViewMode('preview');
      setPrompt('');
      setRuntimeError(null);
      onNotify(
        safety.status === 'blocked' ? 'Module Held by Safety Shield' : 'Feature Evolved & AST-Checked',
        safety.status === 'blocked'
          ? 'Blocked unsafe patterns before running.'
          : `${newMod.title} verified (${initialReport.passedCount}/${initialReport.totalCount} tests passed).`,
        safety.status === 'blocked' ? 'warning' : 'success'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRunAstRefactor = (mod: EvolvedModule) => {
    const refactor = runAutonomousAstRefactor(mod.code);
    setLastRefactorById((prev) => ({ ...prev, [mod.id]: refactor }));

    if (!refactor.changed) {
      const report = runAutomatedVerificationSuite(mod.code, runtimeError, sandboxStatus === 'ready');
      setReportById((prev) => ({ ...prev, [mod.id]: report }));
      setViewMode('pipeline');
      onNotify('AST Already Clean', 'No unsafe or outdated patterns needed refactoring.', 'info');
      return refactor;
    }

    setLastDiffById((prev) => ({ ...prev, [mod.id]: { before: mod.code, after: refactor.refactoredCode } }));
    const safety = analyzeModuleSafetyAndSyntax(refactor.refactoredCode);
    const nextVer = mod.version + 1;
    const now = new Date().toISOString();
    const summary = refactor.appliedTransforms.map((t) => `${t.rule} (${t.count})`).join(', ');
    const report = runAutomatedVerificationSuite(refactor.refactoredCode, null, false);

    setModules((prev) =>
      prev.map((m) =>
        m.id === mod.id
          ? {
              ...m,
              code: refactor.refactoredCode,
              version: nextVer,
              safety,
              deployStatus: report.readyForDeploy ? 'verified' : 'blocked',
              updatedAt: now,
              versions: [
                {
                  version: nextVer,
                  code: refactor.refactoredCode,
                  note: `AST Refactor: ${summary}`,
                  createdAt: now,
                  safetyScore: safety.score,
                },
                ...m.versions,
              ].slice(0, 8),
            }
          : m
      )
    );
    setReportById((prev) => ({ ...prev, [mod.id]: report }));
    setRuntimeError(null);
    setSandboxStatus('idle');
    setViewMode('pipeline');
    onNotify('AST Refactor Applied', `Upgraded to v${nextVer}: ${summary}.`, 'success');
    return refactor;
  };

  const handleRunVerification = (mod: EvolvedModule) => {
    const report = runAutomatedVerificationSuite(mod.code, runtimeError, sandboxStatus === 'ready');
    setReportById((prev) => ({ ...prev, [mod.id]: report }));
    setModules((prev) =>
      prev.map((m) =>
        m.id === mod.id
          ? {
              ...m,
              deployStatus:
                !report.readyForDeploy
                  ? 'blocked'
                  : m.deployStatus === 'deployed' && m.lastDeployVersion === m.version
                  ? 'deployed'
                  : 'verified',
            }
          : m
      )
    );
    setViewMode('pipeline');
    onNotify(
      report.readyForDeploy ? 'Pre-Deploy Verification Passed' : 'Verification Found Blocking Issues',
      `${report.passedCount}/${report.totalCount} passed (${report.warnCount} warnings, ${report.failedCount} failed).`,
      report.readyForDeploy ? 'success' : 'warning'
    );
    return report;
  };

  const handleVerifyAndDeploy = async (mod: EvolvedModule) => {
    setIsDeploying(true);
    setViewMode('pipeline');
    try {
      let targetCode = mod.code;
      let targetVersion = mod.version;
      let nextVersions = mod.versions;
      let appliedSummary = '';

      let refactorChanged = false;
      if (settings.autoAstRefactor) {
        const refactor = runAutonomousAstRefactor(targetCode);
        setLastRefactorById((prev) => ({ ...prev, [mod.id]: refactor }));
        if (refactor.changed) {
          refactorChanged = true;
          setLastDiffById((prev) => ({ ...prev, [mod.id]: { before: targetCode, after: refactor.refactoredCode } }));
          targetCode = refactor.refactoredCode;
          targetVersion += 1;
          appliedSummary = refactor.appliedTransforms.map((t) => `${t.rule} (${t.count})`).join(', ');
          nextVersions = [
            {
              version: targetVersion,
              code: targetCode,
              note: `Pre-deploy AST refactor: ${appliedSummary}`,
              createdAt: new Date().toISOString(),
              safetyScore: analyzeModuleSafetyAndSyntax(targetCode).score,
            },
            ...mod.versions,
          ].slice(0, 8);
        }
      }

      const report = runAutomatedVerificationSuite(
        targetCode,
        refactorChanged ? null : runtimeError,
        refactorChanged ? false : sandboxStatus === 'ready'
      );
      setReportById((prev) => ({ ...prev, [mod.id]: report }));
      const now = new Date().toISOString();
      const updatedSafety = analyzeModuleSafetyAndSyntax(targetCode);

      if (!report.readyForDeploy) {
        setModules((prev) =>
          prev.map((m) =>
            m.id === mod.id
              ? {
                  ...m,
                  code: targetCode,
                  version: targetVersion,
                  versions: nextVersions,
                  safety: updatedSafety,
                  deployStatus: 'blocked',
                  updatedAt: now,
                  deployLog: [
                    {
                      at: now,
                      version: targetVersion,
                      hash: report.manifestHash,
                      score: report.score,
                      status: 'blocked' as const,
                      note: `Blocked by verification (${report.failedCount} failed check(s)).`,
                    },
                    ...(m.deployLog || []),
                  ].slice(0, 10),
                }
              : m
          )
        );
        onNotify(
          'Deployment Blocked by Test Gate',
          `Fix ${report.failedCount} required check(s) before deploying.`,
          'warning'
        );
        return;
      }

      setModules((prev) =>
        prev.map((m) =>
          m.id === mod.id
            ? {
                ...m,
                code: targetCode,
                version: targetVersion,
                versions: nextVersions,
                safety: updatedSafety,
                approved: true,
                enabled: true,
                deployStatus: 'deployed',
                lastDeployedAt: now,
                lastDeployHash: report.manifestHash,
                lastDeployVersion: targetVersion,
                updatedAt: now,
                deployLog: [
                  {
                    at: now,
                    version: targetVersion,
                    hash: report.manifestHash,
                    score: report.score,
                    status: 'deployed' as const,
                    note: appliedSummary
                      ? `AST refactored (${appliedSummary}) & deployed #${report.manifestHash}.`
                      : `Verified (${report.score}/100) & deployed #${report.manifestHash}.`,
                  },
                  ...(m.deployLog || []),
                ].slice(0, 10),
              }
            : m
        )
      );
      onNotify(
        'Deployed Safely',
        `${mod.title} v${targetVersion} (#${report.manifestHash}) passed verification and deployed.`,
        'success'
      );
    } finally {
      setIsDeploying(false);
    }
  };

  const handleEvolveOrFix = async (mod: EvolvedModule, errMessage?: string) => {
    const cleanFeedback = feedback.trim();
    if (!errMessage && cleanFeedback.length < 3) {
      onNotify('Add Improvement Note', 'Describe what to improve or add in the feedback box.', 'warning');
      return;
    }

    setIsGenerating(true);
    try {
      const result = await callEvolveBackend({
        prompt: mod.prompt,
        category: mod.category,
        previousCode: mod.code,
        feedback: cleanFeedback || undefined,
        runtimeError: errMessage || undefined,
      });

      let finalCode = result.code;
      const refactorRes = settings.autoAstRefactor
        ? runAutonomousAstRefactor(result.code)
        : null;
      if (refactorRes?.changed) {
        finalCode = refactorRes.refactoredCode;
      }

      const safety = analyzeModuleSafetyAndSyntax(finalCode);
      if (safety.status === 'blocked') {
        onNotify('Update Blocked by Safety Shield', safety.errors[0] || 'Unsafe pattern detected.', 'warning');
        return;
      }

      const report = runAutomatedVerificationSuite(finalCode, null, false);
      const nextVer = mod.version + 1;
      const now = new Date().toISOString();
      const refactorNote = refactorRes?.changed
        ? ` • AST: ${refactorRes.appliedTransforms.reduce((acc, t) => acc + t.count, 0)} fix(es)`
        : '';
      const updated: EvolvedModule = {
        ...mod,
        code: finalCode,
        version: nextVer,
        source: result.source,
        safety,
        deployStatus: report.readyForDeploy ? 'verified' : 'blocked',
        updatedAt: now,
        versions: [
          {
            version: nextVer,
            code: finalCode,
            note: (errMessage ? `Auto-fix: ${errMessage.slice(0, 60)}` : cleanFeedback.slice(0, 80)) + refactorNote,
            createdAt: now,
            safetyScore: safety.score,
          },
          ...mod.versions,
        ].slice(0, 8),
      };

      setModules((prev) => prev.map((m) => (m.id === mod.id ? updated : m)));
      if (refactorRes) {
        setLastRefactorById((prev) => ({ ...prev, [mod.id]: refactorRes }));
        if (refactorRes.changed) {
          setLastDiffById((prev) => ({ ...prev, [mod.id]: { before: result.code, after: finalCode } }));
        }
      }
      setReportById((prev) => ({ ...prev, [mod.id]: report }));
      setFeedback('');
      setRuntimeError(null);
      setSandboxStatus('idle');
      onNotify(
        errMessage ? 'Auto-Fix Applied' : `Evolved to v${nextVer}`,
        `${mod.title} updated cleanly • Safety ${safety.score}/100 • Tests ${report.passedCount}/${report.totalCount}.${refactorNote}`,
        'success'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  // Optional 1-shot automatic self-heal when sandbox reports a runtime error
  useEffect(() => {
    if (
      runtimeError &&
      activeModule &&
      settings.autoHealEnabled &&
      !isGenerating &&
      !autoHealTriedForId[activeModule.id]
    ) {
      setAutoHealTriedForId((prev) => ({ ...prev, [activeModule.id]: true }));
      void handleEvolveOrFix(activeModule, runtimeError);
    }
  }, [runtimeError, activeModule?.id, settings.autoHealEnabled, isGenerating]);

  const handleRollback = (mod: EvolvedModule, versionNumber: number) => {
    const target = mod.versions.find((v) => v.version === versionNumber);
    if (!target) return;
    const safety = analyzeModuleSafetyAndSyntax(target.code);
    const report = runAutomatedVerificationSuite(target.code, null, false);
    const now = new Date().toISOString();
    setModules((prev) =>
      prev.map((m) =>
        m.id === mod.id
          ? {
              ...m,
              code: target.code,
              version: target.version,
              safety,
              deployStatus:
                !report.readyForDeploy
                  ? 'blocked'
                  : m.lastDeployVersion === target.version && m.lastDeployHash === report.manifestHash
                  ? 'deployed'
                  : 'verified',
              updatedAt: now,
            }
          : m
      )
    );
    setReportById((prev) => ({ ...prev, [mod.id]: report }));
    setRuntimeError(null);
    setSandboxStatus('idle');
    setViewMode('preview');
    onNotify('Rollback Complete', `${mod.title} restored to v${versionNumber} (${report.passedCount}/${report.totalCount} tests pass).`, 'info');
  };

  const handleToggleApproval = (id: string) => {
    setModules((prev) =>
      prev.map((m) => (m.id === id ? { ...m, approved: !m.approved } : m))
    );
  };

  const handleToggleEnabled = (id: string) => {
    setModules((prev) =>
      prev.map((m) => (m.id === id ? { ...m, enabled: !m.enabled } : m))
    );
  };

  const handleDeleteModule = (id: string) => {
    setModules((prev) => {
      const next = prev.filter((m) => m.id !== id);
      if (selectedId === id) {
        setSelectedId(next[0]?.id || null);
      }
      return next;
    });
    onNotify('Module Removed', 'Deleted from your local evolved library.', 'info');
  };

  const handleCopyCode = async (mod: EvolvedModule) => {
    try {
      await navigator.clipboard.writeText(mod.code);
      setCopiedId(mod.id);
      setTimeout(() => setCopiedId(null), 1800);
      onNotify('Code Copied', 'Standalone HTML/CSS/JS copied to clipboard.', 'success');
    } catch {
      onNotify('Copy Failed', 'Clipboard permission denied.', 'warning');
    }
  };

  const handleExportHtml = (mod: EvolvedModule) => {
    const blob = new Blob([mod.code], { type: 'text/html;charset=utf-8' });
    const slug = mod.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32) || 'module';
    safeDownloadMedia(blob, `icallog-${slug}-v${mod.version}.html`);
    onNotify('Exported HTML', `Saved standalone file for ${mod.title}.`, 'success');
  };

  const handleExportBackup = () => {
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), modules }, null, 2)], {
      type: 'application/json',
    });
    safeDownloadMedia(blob, 'icallog-evolved-modules-backup.json');
    onNotify('Backup Saved', `Exported ${modules.length} evolved modules safely.`, 'success');
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const incoming = Array.isArray(parsed?.modules) ? parsed.modules : [];
      const sanitized: EvolvedModule[] = incoming
        .filter((m: any) => m && typeof m.code === 'string' && typeof m.title === 'string')
        .slice(0, 20)
        .map((m: any) => {
          const safety = analyzeModuleSafetyAndSyntax(m.code);
          const report = runAutomatedVerificationSuite(m.code, null, false);
          return {
            ...m,
            id: `evo_imp_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
            safety,
            deployStatus: report.readyForDeploy ? 'verified' : 'blocked',
            approved: safety.status !== 'blocked' && !settings.requireApproval,
            enabled: safety.status !== 'blocked',
          };
        });
      if (sanitized.length === 0) {
        onNotify('Import Empty', 'No valid modules found in that JSON backup.', 'warning');
        return;
      }
      setModules((prev) => [...sanitized, ...prev].slice(0, 25));
      setSelectedId(sanitized[0].id);
      onNotify('Backup Imported', `Loaded ${sanitized.length} modules after safety scan.`, 'success');
    } catch {
      onNotify('Invalid Backup', 'Could not read that JSON file.', 'error');
    }
  };

  const sandboxSrcDoc = useMemo(() => {
    if (!activeModule) return '';
    if (activeModule.safety.status === 'blocked' || !activeModule.enabled || settings.safeModeOnly) {
      return '';
    }
    if (settings.requireApproval && !activeModule.approved) {
      return '';
    }
    return buildSandboxedSrcDoc(activeModule.code, activeModule.id);
  }, [activeModule, settings.safeModeOnly, settings.requireApproval]);

  const safeCount = modules.filter((m) => m.safety.status === 'safe').length;
  const blockedCount = modules.filter((m) => m.safety.status === 'blocked').length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Header & Deploy Safety Shield */}
      <div className="rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950/70 to-slate-950 border border-cyan-500/30 p-6 shadow-2xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-mono font-bold text-cyan-300 bg-cyan-950/80 border border-cyan-500/40 px-3 py-1 rounded-full">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Deploy-Safe Self-Evolving Lab</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              Self-Evolving Feature Studio
            </h1>
            <p className="text-sm text-slate-300 max-w-2xl">
              Describe any new tool, calculator, tracker, or mini-game. It writes the code, scans for syntax and safety issues, runs inside an isolated sandbox, and auto-heals errors — without ever breaking your main site or Netlify deploy.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 shrink-0">
            <div className="rounded-2xl bg-slate-950/80 border border-emerald-500/30 px-3.5 py-2.5">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-300">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Core Site</span>
              </div>
              <div className="text-xs font-mono text-white mt-0.5">Protected</div>
            </div>
            <div className="rounded-2xl bg-slate-950/80 border border-cyan-500/30 px-3.5 py-2.5">
              <div className="text-[11px] font-bold text-cyan-300">AI Engine</div>
              <div className="text-xs font-mono text-white mt-0.5">
                {backendOnline === null ? 'Checking...' : backendOnline ? 'Live AI' : 'Local Safe'}
              </div>
            </div>
            <div className="rounded-2xl bg-slate-950/80 border border-indigo-500/30 px-3.5 py-2.5">
              <div className="text-[11px] font-bold text-indigo-300">Safe Modules</div>
              <div className="text-xs font-mono text-white mt-0.5">{safeCount} / {modules.length}</div>
            </div>
            <div className="rounded-2xl bg-slate-950/80 border border-amber-500/30 px-3.5 py-2.5">
              <div className="text-[11px] font-bold text-amber-300">Blocked</div>
              <div className="text-xs font-mono text-white mt-0.5">{blockedCount}</div>
            </div>
          </div>
        </div>

        {/* Governance & Safe Mode Bar */}
        <div className="mt-5 pt-4 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSettings((s) => ({ ...s, autoHealEnabled: !s.autoHealEnabled }))}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-all cursor-pointer ${
                settings.autoHealEnabled
                  ? 'bg-emerald-950/80 border-emerald-500/50 text-emerald-300'
                  : 'bg-slate-900 border-slate-700 text-slate-400'
              }`}
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>Auto-Heal Errors: {settings.autoHealEnabled ? 'ON' : 'OFF'}</span>
            </button>

            <button
              type="button"
              onClick={() => setSettings((s) => ({ ...s, autoAstRefactor: !s.autoAstRefactor }))}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-all cursor-pointer ${
                settings.autoAstRefactor
                  ? 'bg-cyan-950/80 border-cyan-500/50 text-cyan-300'
                  : 'bg-slate-900 border-slate-700 text-slate-400'
              }`}
            >
              <GitCompare className="w-3.5 h-3.5" />
              <span>Auto AST Refactor: {settings.autoAstRefactor ? 'ON' : 'OFF'}</span>
            </button>

            <button
              type="button"
              onClick={() => setSettings((s) => ({ ...s, requireApproval: !s.requireApproval }))}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-all cursor-pointer ${
                settings.requireApproval
                  ? 'bg-amber-950/80 border-amber-500/50 text-amber-300'
                  : 'bg-slate-900 border-slate-700 text-slate-300'
              }`}
            >
              {settings.requireApproval ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
              <span>{settings.requireApproval ? 'Approval Required' : 'Auto-Run in Sandbox'}</span>
            </button>

            <button
              type="button"
              onClick={() => setSettings((s) => ({ ...s, safeModeOnly: !s.safeModeOnly }))}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-all cursor-pointer ${
                settings.safeModeOnly
                  ? 'bg-rose-950/80 border-rose-500/50 text-rose-300'
                  : 'bg-slate-900 border-slate-700 text-slate-400'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Safe Mode: {settings.safeModeOnly ? 'PAUSED' : 'Normal'}</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportBackup}
              className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200 flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Backup JSON</span>
            </button>
            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200 flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import</span>
            </button>
            <input
              ref={importInputRef}
              id="evolve-import-backup"
              name="evolveImportBackup"
              type="file"
              accept=".json,application/json"
              onChange={handleImportBackup}
              className="hidden"
            />
          </div>
        </div>
      </div>

      {/* Create New Feature Box */}
      <div className="rounded-3xl bg-slate-900/90 border border-slate-800 p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-3">
            <label htmlFor="evolve-category" className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
              Feature Type
            </label>
            <select
              id="evolve-category"
              name="evolveCategory"
              value={category}
              onChange={(e) => setCategory(e.target.value as EvolvedModule['category'])}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-cyan-500"
            >
              {CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-9">
            <label htmlFor="evolve-prompt" className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
              Describe the New Feature to Build (English or Hinglish)
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="evolve-prompt"
                name="evolvePrompt"
                type="text"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !isGenerating) {
                    void handleGenerateNew();
                  }
                }}
                placeholder="e.g. Loan EMI calculator with sliders and breakdown, or Pomodoro timer with break mode..."
                className="flex-1 px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
              />
              <button
                type="button"
                disabled={isGenerating}
                onClick={() => void handleGenerateNew()}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 disabled:opacity-60 text-white text-sm font-bold flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer shadow-lg shadow-cyan-500/20"
              >
                {isGenerating ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Evolving...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Evolve Feature</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-mono text-slate-400 mr-1">Quick build:</span>
          {EVOLVE_STARTERS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              disabled={isGenerating}
              onClick={() => void handleGenerateNew(preset.prompt, preset.category)}
              className="px-3 py-1.5 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-800 hover:border-cyan-500/50 text-xs font-semibold text-slate-200 flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <span>{preset.icon}</span>
              <span>{preset.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Evolved Modules Library */}
        <div className="lg:col-span-4 rounded-3xl bg-slate-900/90 border border-slate-800 p-4 space-y-3 max-h-[680px] overflow-y-auto">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-sm font-bold text-white">Evolved Modules ({modules.length})</h2>
            <span className="text-[10px] font-mono text-slate-400">Stored safely in browser</span>
          </div>

          {modules.length === 0 ? (
            <div className="rounded-2xl bg-slate-950/70 border border-dashed border-slate-800 p-6 text-center space-y-2">
              <Sparkles className="w-7 h-7 text-cyan-400 mx-auto" />
              <p className="text-sm font-bold text-white">No evolved features yet</p>
              <p className="text-xs text-slate-400">
                Click any quick-build starter above or describe your own feature to generate it inside the sandbox.
              </p>
            </div>
          ) : (
            modules.map((mod) => {
              const isSelected = mod.id === selectedId;
              const statusColor =
                mod.safety.status === 'safe'
                  ? 'text-emerald-300 border-emerald-500/40 bg-emerald-950/60'
                  : mod.safety.status === 'warning'
                  ? 'text-amber-300 border-amber-500/40 bg-amber-950/60'
                  : 'text-rose-300 border-rose-500/40 bg-rose-950/60';
              return (
                <div
                  key={mod.id}
                  onClick={() => setSelectedId(mod.id)}
                  className={`rounded-2xl border p-3.5 cursor-pointer transition-all space-y-2 ${
                    isSelected
                      ? 'bg-slate-950 border-cyan-500 shadow-lg shadow-cyan-500/10'
                      : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-lg shrink-0">{mod.icon}</span>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white truncate">{mod.title}</div>
                        <div className="text-[11px] text-slate-400 font-mono">
                          v{mod.version} • {mod.source === 'gemini-helium' ? 'AI' : 'Local'}
                        </div>
                      </div>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border shrink-0 ${statusColor}`}>
                      {mod.safety.score}/100
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 line-clamp-2">{mod.description}</p>
                  <div className="flex items-center justify-between pt-1">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleEnabled(mod.id);
                        }}
                        className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border cursor-pointer ${
                          mod.enabled
                            ? 'bg-cyan-950 text-cyan-300 border-cyan-500/40'
                            : 'bg-slate-900 text-slate-500 border-slate-700'
                        }`}
                      >
                        {mod.enabled ? 'Enabled' : 'Disabled'}
                      </button>
                      {settings.requireApproval && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleApproval(mod.id);
                          }}
                          className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border cursor-pointer ${
                            mod.approved
                              ? 'bg-emerald-950 text-emerald-300 border-emerald-500/40'
                              : 'bg-amber-950 text-amber-300 border-amber-500/40'
                          }`}
                        >
                          {mod.approved ? 'Approved' : 'Approve'}
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteModule(mod.id);
                      }}
                      className="p-1 text-slate-500 hover:text-rose-400 cursor-pointer"
                      aria-label={`Delete ${mod.title}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Right: Isolated Sandbox Preview, Code, History & Auto-Fix */}
        <div className="lg:col-span-8 rounded-3xl bg-slate-900/90 border border-slate-800 overflow-hidden flex flex-col">
          {!activeModule ? (
            <div className="flex-1 min-h-[420px] flex flex-col items-center justify-center p-8 text-center space-y-3">
              <Play className="w-10 h-10 text-cyan-400" />
              <h3 className="text-lg font-bold text-white">Isolated Sandbox Ready</h3>
              <p className="text-sm text-slate-400 max-w-md">
                Every generated feature runs inside a strict sandbox with network and cookie access blocked, so testing or adding new features can never crash your live site.
              </p>
            </div>
          ) : (
            <>
              {/* Toolbar */}
              <div className="p-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="text-xl">{activeModule.icon}</span>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-white truncate">{activeModule.title}</h3>
                    <div className="flex items-center gap-2 text-[11px] font-mono">
                      <span className="text-slate-400">v{activeModule.version}</span>
                      {sandboxStatus === 'ready' && !runtimeError && (
                        <span className="text-emerald-400 inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" /> Running cleanly
                        </span>
                      )}
                      {runtimeError && (
                        <span className="text-rose-400 inline-flex items-center gap-1">
                          <XCircle className="w-3 h-3" /> Error caught safely
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setViewMode('preview')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer ${
                      viewMode === 'preview' ? 'bg-cyan-600 text-white' : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Preview</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('code')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer ${
                      viewMode === 'code' ? 'bg-cyan-600 text-white' : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    <Code2 className="w-3.5 h-3.5" />
                    <span>Code</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('pipeline')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer ${
                      viewMode === 'pipeline' ? 'bg-cyan-600 text-white' : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    <FlaskConical className="w-3.5 h-3.5" />
                    <span>AST &amp; Tests</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('history')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer ${
                      viewMode === 'history' ? 'bg-cyan-600 text-white' : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    <History className="w-3.5 h-3.5" />
                    <span>v{activeModule.versions.length}</span>
                  </button>
                  <button
                    type="button"
                    disabled={isDeploying}
                    onClick={() => void handleVerifyAndDeploy(activeModule)}
                    className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 disabled:opacity-60 text-slate-950 text-xs font-bold flex items-center gap-1 cursor-pointer"
                    title="Run autonomous AST refactor + automated tests before deploying"
                  >
                    <Rocket className="w-3.5 h-3.5" />
                    <span>{isDeploying ? 'Verifying...' : 'Verify & Deploy'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyCode(activeModule)}
                    className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                    title="Copy HTML code"
                  >
                    {copiedId === activeModule.id ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportHtml(activeModule)}
                    className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                    title="Download standalone .html"
                  >
                    <Download className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Safety Issues / Runtime Error Banner */}
              {(activeModule.safety.errors.length > 0 || activeModule.safety.warnings.length > 0 || runtimeError) && (
                <div className="px-4 py-3 bg-amber-950/50 border-b border-amber-500/30 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-start gap-2 text-amber-200">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                    <div className="space-y-0.5">
                      {runtimeError && <div>Sandbox caught error: {runtimeError}</div>}
                      {activeModule.safety.errors.map((err, i) => (
                        <div key={i}>{err}</div>
                      ))}
                      {activeModule.safety.warnings.map((w, i) => (
                        <div key={i} className="text-amber-300/90">{w}</div>
                      ))}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={isGenerating}
                    onClick={() =>
                      void handleEvolveOrFix(
                        activeModule,
                        runtimeError || activeModule.safety.errors[0] || activeModule.safety.warnings[0]
                      )
                    }
                    className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    <span>Auto-Fix Now</span>
                  </button>
                </div>
              )}

              {/* Stage */}
              <div className="flex-1 min-h-[420px] bg-slate-950 relative">
                {viewMode === 'preview' && (
                  sandboxSrcDoc ? (
                    <iframe
                      key={`${activeModule.id}-v${activeModule.version}`}
                      ref={iframeRef}
                      title={activeModule.title}
                      sandbox="allow-scripts"
                      srcDoc={sandboxSrcDoc}
                      className="w-full h-[440px] border-0 bg-[#0b1120]"
                    />
                  ) : (
                    <div className="h-[440px] flex flex-col items-center justify-center p-6 text-center space-y-3">
                      <Lock className="w-8 h-8 text-amber-400" />
                      <p className="text-sm font-bold text-white">
                        {settings.safeModeOnly
                          ? 'Safe Mode is ON — all evolved modules are paused.'
                          : !activeModule.enabled
                          ? 'This module is disabled.'
                          : settings.requireApproval && !activeModule.approved
                          ? 'Waiting for your approval before running.'
                          : 'Blocked by safety scan — click Auto-Fix to repair.'}
                      </p>
                      {settings.requireApproval && !activeModule.approved && activeModule.safety.status !== 'blocked' && (
                        <button
                          type="button"
                          onClick={() => handleToggleApproval(activeModule.id)}
                          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                        >
                          Approve &amp; Run in Sandbox
                        </button>
                      )}
                    </div>
                  )
                )}

                {viewMode === 'code' && (
                  <pre className="w-full h-[440px] overflow-auto p-4 text-[11px] leading-relaxed font-mono text-cyan-200 bg-slate-950 whitespace-pre-wrap">
                    {activeModule.code}
                  </pre>
                )}

                {viewMode === 'pipeline' && (() => {
                  const currentReport =
                    reportById[activeModule.id] ||
                    runAutomatedVerificationSuite(activeModule.code, runtimeError, sandboxStatus === 'ready');
                  const lastRefactor = lastRefactorById[activeModule.id];
                  const lastDiff = lastDiffById[activeModule.id];
                  const compactDiff = lastDiff ? computeCompactDiff(lastDiff.before, lastDiff.after, 36) : null;
                  const isCurrentVersionDeployed =
                    activeModule.deployStatus === 'deployed' &&
                    activeModule.lastDeployVersion === activeModule.version;
                  const handleExportReport = () => {
                    const payload = {
                      module: {
                        id: activeModule.id,
                        title: activeModule.title,
                        version: activeModule.version,
                        category: activeModule.category,
                        deployStatus: activeModule.deployStatus || 'draft',
                      },
                      report: currentReport,
                      lastRefactor: lastRefactor
                        ? {
                            changed: lastRefactor.changed,
                            revertedBlocks: lastRefactor.revertedBlocks,
                            appliedTransforms: lastRefactor.appliedTransforms,
                            metricsBefore: lastRefactor.metricsBefore,
                            metricsAfter: lastRefactor.metricsAfter,
                          }
                        : null,
                      deployLog: activeModule.deployLog || [],
                      exportedAt: new Date().toISOString(),
                    };
                    const slug = activeModule.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32) || 'module';
                    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
                    safeDownloadMedia(blob, `icallog-verify-${slug}-v${activeModule.version}.json`);
                    onNotify('Report Exported', `Saved verification certificate #${currentReport.manifestHash}.`, 'success');
                  };
                  return (
                    <div className="p-4 space-y-4 h-[440px] overflow-y-auto">
                      {/* Action Buttons & Deploy Gate Summary */}
                      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-900 border border-slate-800">
                        <div>
                          <div className="text-xs font-mono font-bold text-cyan-300 flex items-center gap-2">
                            <span>DEPLOY GATE:</span>
                            <span
                              className={
                                isCurrentVersionDeployed
                                  ? 'text-emerald-400'
                                  : currentReport.readyForDeploy
                                  ? 'text-cyan-300'
                                  : 'text-rose-400'
                              }
                            >
                              {isCurrentVersionDeployed
                                ? `DEPLOYED (#${activeModule.lastDeployHash})`
                                : currentReport.readyForDeploy
                                ? 'READY TO DEPLOY'
                                : 'BLOCKED'}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5 font-mono">
                            Score {currentReport.score}/100 • {currentReport.passedCount} pass, {currentReport.warnCount} warn, {currentReport.failedCount} fail • Hash #{currentReport.manifestHash}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleRunAstRefactor(activeModule)}
                            className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                          >
                            <GitCompare className="w-3.5 h-3.5" />
                            <span>Run AST Refactor</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRunVerification(activeModule)}
                            className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                          >
                            <FlaskConical className="w-3.5 h-3.5" />
                            <span>Re-Run Tests</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleExportReport}
                            className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                            title="Export verification certificate as JSON"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Report JSON</span>
                          </button>
                        </div>
                      </div>

                      {/* AST Structural Metrics */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800">
                          <div className="text-[10px] font-mono text-slate-400">AST Nodes</div>
                          <div className="text-base font-bold text-white">{currentReport.metrics.nodeCount}</div>
                        </div>
                        <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800">
                          <div className="text-[10px] font-mono text-slate-400">Functions</div>
                          <div className="text-base font-bold text-white">{currentReport.metrics.functionCount}</div>
                        </div>
                        <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800">
                          <div className="text-[10px] font-mono text-slate-400">Complexity</div>
                          <div className="text-base font-bold text-white">{currentReport.metrics.cyclomaticComplexity}</div>
                        </div>
                        <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800">
                          <div className="text-[10px] font-mono text-slate-400">Max Nesting</div>
                          <div className="text-base font-bold text-white">{currentReport.metrics.maxNestingDepth}</div>
                        </div>
                      </div>

                      {/* Last Autonomous AST Refactor Transforms & Live Diff */}
                      {lastRefactor && (
                        <div className="p-3.5 rounded-2xl bg-indigo-950/35 border border-indigo-500/30 space-y-2.5">
                          <div className="text-xs font-bold text-indigo-200 flex items-center justify-between">
                            <span>Last AST Refactor Report</span>
                            <span className="text-[10px] font-mono text-indigo-300">
                              {lastRefactor.changed
                                ? `${lastRefactor.appliedTransforms.reduce((a, b) => a + b.count, 0)} edit(s) applied`
                                : 'No changes needed'}
                            </span>
                          </div>
                          {lastRefactor.appliedTransforms.length > 0 && (
                            <div className="space-y-1">
                              {lastRefactor.appliedTransforms.map((t) => (
                                <div key={t.rule} className="text-[11px] text-slate-300 flex items-center justify-between">
                                  <span>
                                    <span className="font-mono text-cyan-300">{t.rule}</span>: {t.description}
                                  </span>
                                  <span className="font-mono font-bold text-emerald-300 ml-2">×{t.count}</span>
                                </div>
                              ))}
                            </div>
                          )}
                          {compactDiff && compactDiff.lines.length > 0 && (
                            <div className="pt-2 border-t border-indigo-500/20 space-y-1">
                              <div className="text-[10px] font-mono text-indigo-300 flex items-center justify-between">
                                <span>Live Diff Preview</span>
                                <span>
                                  <span className="text-emerald-300">+{compactDiff.addedCount}</span>{' '}
                                  <span className="text-rose-300">-{compactDiff.removedCount}</span>
                                </span>
                              </div>
                              <div className="max-h-40 overflow-auto rounded-lg bg-slate-950/90 border border-slate-800 p-2 font-mono text-[10px] leading-relaxed">
                                {compactDiff.lines.map((line, idx) => (
                                  <div
                                    key={`${line.kind}-${line.lineNumber}-${idx}`}
                                    className={
                                      line.kind === 'added'
                                        ? 'bg-emerald-950/50 text-emerald-200 px-1.5 whitespace-pre'
                                        : 'bg-rose-950/50 text-rose-200 px-1.5 whitespace-pre'
                                    }
                                  >
                                    {line.kind === 'added' ? '+' : '-'} {line.lineNumber}: {line.text}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Automated Test Suite Results */}
                      <div className="space-y-2">
                        <div className="text-xs font-bold text-white">Automated Pre-Deploy Verification Checks</div>
                        {currentReport.tests.map((test) => (
                          <div
                            key={test.id}
                            className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 flex items-start justify-between gap-3"
                          >
                            <div className="flex items-start gap-2.5 min-w-0">
                              {test.status === 'pass' ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                              ) : test.status === 'warn' ? (
                                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                              ) : (
                                <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                              )}
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-white">
                                  {test.name}
                                  {test.required && (
                                    <span className="ml-1.5 text-[9px] font-mono text-slate-400">[REQUIRED]</span>
                                  )}
                                </div>
                                <div className="text-[11px] text-slate-400 mt-0.5">{test.detail}</div>
                              </div>
                            </div>
                            <span
                              className={`text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded-full shrink-0 ${
                                test.status === 'pass'
                                  ? 'bg-emerald-950 text-emerald-300'
                                  : test.status === 'warn'
                                  ? 'bg-amber-950 text-amber-300'
                                  : 'bg-rose-950 text-rose-300'
                              }`}
                            >
                              {test.status}
                            </span>
                          </div>
                        ))}
                      </div>

                      {/* Deploy Trigger Log */}
                      {activeModule.deployLog && activeModule.deployLog.length > 0 && (
                        <div className="space-y-1.5 pt-2 border-t border-slate-800">
                          <div className="text-xs font-bold text-white">Recent Deployment Gate Log</div>
                          {activeModule.deployLog.map((entry, idx) => (
                            <div
                              key={`${entry.at}-${idx}`}
                              className="text-[11px] font-mono flex items-center justify-between gap-2 text-slate-400 bg-slate-900/60 px-3 py-1.5 rounded-lg"
                            >
                              <span className={entry.status === 'deployed' ? 'text-emerald-300' : 'text-rose-300'}>
                                [{entry.status.toUpperCase()}] v{entry.version} #{entry.hash}
                              </span>
                              <span className="truncate flex-1">{entry.note}</span>
                              <span className="shrink-0">{new Date(entry.at).toLocaleTimeString()}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })()}

                {viewMode === 'history' && (
                  <div className="p-4 space-y-2.5 h-[440px] overflow-y-auto">
                    {activeModule.versions.map((ver) => (
                      <div
                        key={ver.version}
                        className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-3"
                      >
                        <div>
                          <div className="text-sm font-bold text-white">
                            Version {ver.version}{' '}
                            {ver.version === activeModule.version && (
                              <span className="ml-1.5 text-[10px] font-mono text-emerald-400">(Active)</span>
                            )}
                          </div>
                          <div className="text-xs text-slate-400 mt-0.5">{ver.note}</div>
                          <div className="text-[10px] font-mono text-slate-500 mt-1">
                            Safety {ver.safetyScore}/100 • {new Date(ver.createdAt).toLocaleString()}
                          </div>
                        </div>
                        {ver.version !== activeModule.version && (
                          <button
                            type="button"
                            onClick={() => handleRollback(activeModule, ver.version)}
                            className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white flex items-center gap-1 cursor-pointer shrink-0"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Rollback</span>
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Evolve / Improve Existing Module Bar */}
              <div className="p-4 border-t border-slate-800 bg-slate-900/95 flex flex-col sm:flex-row gap-2">
                <input
                  id="evolve-feedback-input"
                  name="evolveFeedbackInput"
                  type="text"
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !isGenerating) {
                      void handleEvolveOrFix(activeModule);
                    }
                  }}
                  placeholder="Ask to evolve this feature (e.g. add dark/light toggle, reset button, extra chart)..."
                  className="flex-1 px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
                />
                <button
                  type="button"
                  disabled={isGenerating}
                  onClick={() => void handleEvolveOrFix(activeModule)}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Evolve v{activeModule.version + 1}</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
